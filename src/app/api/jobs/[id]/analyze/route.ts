import { z } from "zod";
import { db } from "@/lib/db";
import { analyzeJobPosting } from "@/lib/ai";
import { errorResponse, firstIssueMessage } from "@/lib/http";
import { computeResult } from "@/lib/scoring";

type Ctx = RouteContext<"/api/jobs/[id]/analyze">;

const analyzeBodySchema = z.object({
  resumeId: z.number().int().positive().optional(),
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

    const resumes = parsed.data.resumeId
      ? await db.resumeVersion.findMany({ where: { id: parsed.data.resumeId } })
      : await db.resumeVersion.findMany({ orderBy: { updatedAt: "desc" } });
    if (resumes.length === 0) {
      return errorResponse(404, "Resume not found.");
    }

    const outcomes = await Promise.all(
      resumes.map((resume) =>
        analyzeJobPosting(job.description, {
          trackName: resume.trackName,
          resumeText: resume.resumeText,
          keywords: resume.keywords,
        }),
      ),
    );

    const created = [];
    let firstNote: string | null = null;
    let firstAiSummary: string | null = null;
    for (const [i, outcome] of outcomes.entries()) {
      const { score, verdict } = computeResult(outcome.checklist);
      const row = await db.matchAnalysis.create({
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
          resumeUpdatedAt: resumes[i].updatedAt,
        },
      });
      created.push(row);
      if (!firstNote && outcome.note) firstNote = outcome.note;
      if (!firstAiSummary && outcome.aiSummary) firstAiSummary = outcome.aiSummary;
    }

    if (firstAiSummary && !job.aiSummary) {
      await db.jobPosting.update({
        where: { id: jobId },
        data: { aiSummary: firstAiSummary },
      });
    }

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
        createdAt: a.createdAt,
      })),
    });
  } catch (err) {
    console.error("POST /api/jobs/[id]/analyze failed:", err);
    return errorResponse(500, "Failed to run analysis.");
  }
}
