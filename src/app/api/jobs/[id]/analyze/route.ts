import { z } from "zod";
import { db } from "@/lib/db";
import { analyzeJobPosting } from "@/lib/ai";
import { errorResponse, firstIssueMessage } from "@/lib/http";
import { computeResult } from "@/lib/scoring";

type Ctx = RouteContext<"/api/jobs/[id]/analyze">;

const analyzeBodySchema = z.object({
  resumeId: z.number().int().positive().optional(),
  resumeIds: z.array(z.number().int().positive()).optional(),
});

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const jobId = Number(id);
  if (!Number.isInteger(jobId)) return errorResponse(400, "Invalid job id.");

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const parsed = analyzeBodySchema.safeParse(body);
  if (!parsed.success) return errorResponse(400, firstIssueMessage(parsed.error));

  try {
    const job = await db.jobPosting.findUnique({ where: { id: jobId } });
    if (!job) return errorResponse(404, "Job not found.");
    if (!job.description.trim()) {
      return errorResponse(400, "This job has no description to analyze.");
    }

    let resumes;
    if (parsed.data.resumeIds) {
      const ids = [...new Set(parsed.data.resumeIds)];
      if (ids.length === 0) return errorResponse(400, "Pick at least one resume.");
      const found = await db.resumeVersion.findMany({
        where: { id: { in: ids } },
        orderBy: { updatedAt: "desc" },
      });
      if (found.length !== ids.length) return errorResponse(404, "Resume not found.");
      resumes = found;
    } else if (parsed.data.resumeId) {
      resumes = await db.resumeVersion.findMany({ where: { id: parsed.data.resumeId } });
      if (resumes.length === 0) return errorResponse(404, "Resume not found.");
    } else {
      resumes = await db.resumeVersion.findMany({ orderBy: { updatedAt: "desc" } });
      if (resumes.length === 0) return errorResponse(409, "Add a resume first.");
    }

    const outcomes: Awaited<ReturnType<typeof analyzeJobPosting>>[] = [];
    for (const resume of resumes) {
      outcomes.push(
        await analyzeJobPosting(job.description, {
          trackName: resume.trackName,
          resumeText: resume.resumeText,
          keywords: resume.keywords,
        }),
      );
    }

    const firstNote = outcomes.find((o) => o.note)?.note ?? null;
    const firstAiSummary = outcomes.find((o) => o.aiSummary)?.aiSummary ?? null;

    const created = await db.$transaction(async (tx) => {
      const rows = [];
      for (const [i, outcome] of outcomes.entries()) {
        const { score, verdict } = computeResult(outcome.checklist);
        rows.push(
          await tx.matchAnalysis.create({
            data: {
              jobId,
              resumeId: resumes[i].id,
              checklist: outcome.checklist,
              strengths: outcome.strengths,
              gaps: outcome.gaps,
              fixes: outcome.fixes,
              score,
              verdict,
              source: outcome.source,
              model: outcome.model,
              resumeUpdatedAt: resumes[i].updatedAt,
            },
          }),
        );
      }
      if (firstAiSummary && !job.aiSummary) {
        await tx.jobPosting.update({
          where: { id: jobId },
          data: { aiSummary: firstAiSummary },
        });
      }
      return rows;
    });

    return Response.json({
      analyzed: created.length,
      usedAi: created.some((a) => a.source === "AI"),
      note: firstNote,
      analyses: created.map((a) => ({
        id: a.id,
        resumeId: a.resumeId,
        score: a.score,
        verdict: a.verdict,
        source: a.source,
        model: a.model,
        createdAt: a.createdAt,
      })),
    });
  } catch (err) {
    console.error("POST /api/jobs/[id]/analyze failed:", err);
    return errorResponse(500, "Failed to run analysis.");
  }
}
