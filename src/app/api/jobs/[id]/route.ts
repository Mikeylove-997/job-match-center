import { db } from "@/lib/db";
import { errorResponse, firstIssueMessage } from "@/lib/http";
import { latestPerJobResume } from "@/lib/match-stats";
import { jobUpdateSchema } from "@/lib/validation";

type Ctx = RouteContext<"/api/jobs/[id]">;

const APPLIED_STATUSES = ["APPLIED", "INTERVIEW", "OFFER", "REJECTED"];

async function loadJob(ctx: Ctx) {
  const { id } = await ctx.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) return { error: errorResponse(400, "Invalid job id.") };
  const job = await db.jobPosting.findUnique({
    where: { id: numericId },
    include: { company: true, appliedResume: { select: { trackName: true } } },
  });
  if (!job) return { error: errorResponse(404, "Job not found.") };
  return { job, jobId: numericId };
}

export async function GET(_req: Request, ctx: Ctx) {
  const loaded = await loadJob(ctx);
  if (loaded.error) return loaded.error;
  const { job, jobId } = loaded;

  try {
    const analyses = await db.matchAnalysis.findMany({
      where: { jobId },
      orderBy: { createdAt: "asc" },
      include: { resume: { select: { trackName: true, updatedAt: true } } },
    });

    const latest = latestPerJobResume(analyses);
    const matches = [...latest.values()]
      .map((a) => {
        const prev = analyses
          .filter((x) => x.resumeId === a.resumeId && x.createdAt < a.createdAt)
          .at(-1);
        return {
          resumeId: a.resumeId,
          resumeTrack: a.resume.trackName,
          prevScore: prev?.score ?? null,
          id: a.id,
          checklist: a.checklist,
          strengths: a.strengths,
          gaps: a.gaps,
          fixes: a.fixes,
          score: a.score,
          verdict: a.verdict,
          source: a.source,
          model: a.model,
          resumeUpdatedAt: a.resumeUpdatedAt,
          createdAt: a.createdAt,
        };
      })
      .sort((a, b) => b.score - a.score || a.resumeTrack.localeCompare(b.resumeTrack));

    const history = [...analyses]
      .reverse()
      .map((a) => ({
        id: a.id,
        resumeId: a.resumeId,
        resumeTrack: a.resume.trackName,
        checklist: a.checklist,
        strengths: a.strengths,
        gaps: a.gaps,
        fixes: a.fixes,
        score: a.score,
        verdict: a.verdict,
        source: a.source,
        model: a.model,
        resumeUpdatedAt: a.resumeUpdatedAt,
        createdAt: a.createdAt,
        resumeUpdatedSince: a.resumeUpdatedAt < a.resume.updatedAt,
      }));

    return Response.json({
      job: {
        ...job,
        appliedResumeTrack: job.appliedResume?.trackName ?? null,
      },
      matches,
      history,
    });
  } catch (err) {
    console.error("GET /api/jobs/[id] failed:", err);
    return errorResponse(500, "Failed to load job.");
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  const loaded = await loadJob(ctx);
  if (loaded.error) return loaded.error;
  const { job, jobId } = loaded;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "Invalid JSON body.");
  }
  const parsed = jobUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, firstIssueMessage(parsed.error));
  }
  const { status, notes, appliedResumeId, appliedDate, companyName, roleTitle, link, location, description } =
    parsed.data;

  try {
    if (appliedResumeId) {
      const resumeExists = await db.resumeVersion.findUnique({ where: { id: appliedResumeId } });
      if (!resumeExists) {
        return errorResponse(400, "appliedResumeId points to a resume that does not exist.");
      }
    }

    const data: {
      status?: typeof status;
      notes?: string | null;
      appliedResumeId?: number | null;
      appliedDate?: Date | null;
      roleTitle?: string;
      link?: string | null;
      location?: string | null;
      description?: string;
      companyId?: number;
    } = {
      ...(status !== undefined && { status }),
      ...(notes !== undefined && { notes }),
      ...(appliedResumeId !== undefined && { appliedResumeId }),
      ...(appliedDate !== undefined && { appliedDate: appliedDate ? new Date(appliedDate) : null }),
      ...(roleTitle !== undefined && { roleTitle }),
      ...(link !== undefined && { link: link.trim() === "" ? null : link }),
      ...(location !== undefined && { location: location.trim() === "" ? null : location }),
      ...(description !== undefined && { description }),
    };
    const descriptionChanged =
      description !== undefined && description.trim() !== job.description.trim();

    const movingToApplied =
      status !== undefined && APPLIED_STATUSES.includes(status) && !APPLIED_STATUSES.includes(job.status);
    if (movingToApplied) {
      if (appliedDate === undefined && !job.appliedDate) {
        data.appliedDate = new Date();
      }
      if (appliedResumeId === undefined && !job.appliedResumeId) {
        const analyses = await db.matchAnalysis.findMany({
          where: { jobId },
          select: { jobId: true, resumeId: true, score: true, createdAt: true },
          orderBy: { createdAt: "asc" },
        });
        const latest = latestPerJobResume(analyses);
        const best = [...latest.values()].reduce<(typeof analyses)[number] | null>(
          (acc, a) => (!acc || a.score > acc.score ? a : acc),
          null,
        );
        if (best) data.appliedResumeId = best.resumeId;
      }
    }

    const updated = await db.$transaction(async (tx) => {
      if (companyName !== undefined) {
        const nameKey = companyName.toLowerCase().trim();
        const company = await tx.company.upsert({
          where: { nameKey },
          update: {},
          create: { name: companyName, nameKey },
        });
        data.companyId = company.id;
      }
      const saved = await tx.jobPosting.update({
        where: { id: jobId },
        data,
        include: { company: true, appliedResume: { select: { trackName: true } } },
      });
      if (data.companyId && data.companyId !== job.companyId) {
        const remaining = await tx.jobPosting.count({ where: { companyId: job.companyId } });
        if (remaining === 0) {
          await tx.company.delete({ where: { id: job.companyId } });
        }
      }
      return saved;
    });
    return Response.json({
      job: { ...updated, appliedResumeTrack: updated.appliedResume?.trackName ?? null },
      descriptionChanged,
    });
  } catch (err) {
    console.error("PATCH /api/jobs/[id] failed:", err);
    return errorResponse(500, "Failed to update job.");
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const loaded = await loadJob(ctx);
  if (loaded.error) return loaded.error;
  try {
    await db.$transaction(async (tx) => {
      const job = await tx.jobPosting.delete({ where: { id: loaded.jobId } });
      const remainingJobs = await tx.jobPosting.count({ where: { companyId: job.companyId } });
      if (remainingJobs === 0) {
        await tx.company.delete({ where: { id: job.companyId } });
      }
    });
    return Response.json({ deleted: true });
  } catch (err) {
    console.error("DELETE /api/jobs/[id] failed:", err);
    return errorResponse(500, "Failed to delete job.");
  }
}
