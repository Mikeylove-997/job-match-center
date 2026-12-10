import { db } from "@/lib/db";
import { errorResponse, firstIssueMessage } from "@/lib/http";
import { JOB_STATUS_VALUES, type JobStatusValue } from "@/lib/status";
import { jobCreateSchema } from "@/lib/validation";

function normalizeLink(link: string): string | null {
  const trimmed = link.trim();
  return trimmed === "" ? null : trimmed;
}

export async function GET(req: Request) {
  const statusFilter = new URL(req.url).searchParams.get("status");
  if (statusFilter && !JOB_STATUS_VALUES.includes(statusFilter as JobStatusValue)) {
    return errorResponse(400, "Invalid status filter.");
  }

  try {
    const jobs = await db.jobPosting.findMany({
      where: statusFilter ? { status: statusFilter as JobStatusValue } : undefined,
      include: { company: true },
      orderBy: { createdAt: "desc" },
    });
    const analyses = await db.matchAnalysis.findMany({
      select: {
        jobId: true,
        resumeId: true,
        score: true,
        verdict: true,
        createdAt: true,
        resume: { select: { trackName: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    const latest = new Map<string, (typeof analyses)[number]>();
    for (const a of analyses) {
      latest.set(`${a.jobId}:${a.resumeId}`, a);
    }

    const jobsWithBest = jobs.map((job) => {
      const candidates = [...latest.values()].filter((a) => a.jobId === job.id);
      let best: (typeof analyses)[number] | null = null;
      for (const c of candidates) {
        if (!best || c.score > best.score || (c.score === best.score && c.createdAt > best.createdAt)) {
          best = c;
        }
      }
      const prev = best
        ? analyses
            .filter((a) => a.jobId === job.id && a.resumeId === best.resumeId && a.createdAt < best.createdAt)
            .at(-1)
        : null;
      return {
        ...job,
        best: best
          ? {
              score: best.score,
              verdict: best.verdict,
              resumeId: best.resumeId,
              resumeTrack: best.resume.trackName,
              createdAt: best.createdAt,
              prevScore: prev?.score ?? null,
            }
          : null,
      };
    });

    return Response.json({ jobs: jobsWithBest });
  } catch (err) {
    console.error("GET /api/jobs failed:", err);
    return errorResponse(500, "Failed to load jobs.");
  }
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "Invalid JSON body.");
  }
  const parsed = jobCreateSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, firstIssueMessage(parsed.error));
  }
  const { companyName, roleTitle, location, description, notes } = parsed.data;
  const link = parsed.data.link ? normalizeLink(parsed.data.link) : null;
  const nameKey = companyName.toLowerCase().trim();

  try {
    const created = await db.$transaction(async (tx) => {
      const company = await tx.company.upsert({
        where: { nameKey },
        update: {},
        create: { name: companyName, nameKey },
      });
      return tx.jobPosting.create({
        data: {
          companyId: company.id,
          roleTitle,
          link,
          location: location ?? null,
          description,
          notes: notes ?? null,
        },
        include: { company: true },
      });
    });
    return Response.json({ job: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/jobs failed:", err);
    return errorResponse(500, "Failed to create job.");
  }
}
