import { db } from "@/lib/db";
import { errorResponse, firstIssueMessage } from "@/lib/http";
import { resumeCreateSchema } from "@/lib/validation";

export async function GET() {
  try {
    const resumes = await db.resumeVersion.findMany({
      orderBy: { createdAt: "asc" },
    });
    const analyses = await db.matchAnalysis.findMany({
      select: { jobId: true, resumeId: true, score: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });

    const latest = new Map<string, { jobId: number; resumeId: number; score: number }>();
    for (const a of analyses) {
      latest.set(`${a.jobId}:${a.resumeId}`, { jobId: a.jobId, resumeId: a.resumeId, score: a.score });
    }

    const byJob = new Map<number, { resumeId: number; score: number }[]>();
    for (const entry of latest.values()) {
      const arr = byJob.get(entry.jobId) ?? [];
      arr.push({ resumeId: entry.resumeId, score: entry.score });
      byJob.set(entry.jobId, arr);
    }

    const timesBestFit = new Map<number, number>();
    for (const candidates of byJob.values()) {
      const max = Math.max(...candidates.map((c) => c.score));
      for (const c of candidates.filter((x) => x.score === max)) {
        timesBestFit.set(c.resumeId, (timesBestFit.get(c.resumeId) ?? 0) + 1);
      }
    }

    const stats = new Map<number, { avgScore: number | null; analysisCount: number; timesBestFit: number }>();
    for (const r of resumes) {
      const latestScores = [...latest.values()].filter((l) => l.resumeId === r.id).map((l) => l.score);
      const avg =
        latestScores.length === 0
          ? null
          : Math.round(latestScores.reduce((sum, s) => sum + s, 0) / latestScores.length);
      stats.set(r.id, {
        avgScore: avg,
        analysisCount: latestScores.length,
        timesBestFit: timesBestFit.get(r.id) ?? 0,
      });
    }

    return Response.json({
      resumes: resumes.map((r) => ({ ...r, ...stats.get(r.id) })),
    });
  } catch (err) {
    console.error("GET /api/resumes failed:", err);
    return errorResponse(500, "Failed to load resumes.");
  }
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "Invalid JSON body.");
  }
  const parsed = resumeCreateSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, firstIssueMessage(parsed.error));
  }
  const { trackName, resumeText, keywords } = parsed.data;
  try {
    const duplicate = await db.resumeVersion.findFirst({
      where: { trackName: { equals: trackName, mode: "insensitive" } },
    });
    if (duplicate) {
      return errorResponse(409, `A resume track named "${duplicate.trackName}" already exists.`);
    }
    const created = await db.resumeVersion.create({
      data: { trackName, resumeText, keywords },
    });
    return Response.json({ resume: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/resumes failed:", err);
    return errorResponse(500, "Failed to create resume.");
  }
}
