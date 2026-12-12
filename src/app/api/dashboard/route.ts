import { db } from "@/lib/db";
import { errorResponse } from "@/lib/http";
import { latestPerJobResume } from "@/lib/match-stats";
import { JOB_STATUS_OPTIONS } from "@/lib/status";

type ChecklistLike = { requirement: string; status: string };

function normalizeGap(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").replace(/[.:;]$/, "").trim();
}

export async function GET() {
  try {
    const [jobs, resumes, analyses] = await Promise.all([
      db.jobPosting.findMany({
        select: { id: true, roleTitle: true, status: true, createdAt: true, company: { select: { name: true } } },
      }),
      db.resumeVersion.findMany({ select: { id: true, trackName: true } }),
      db.matchAnalysis.findMany({
        orderBy: { createdAt: "asc" },
        select: { id: true, jobId: true, resumeId: true, score: true, verdict: true, source: true, model: true, createdAt: true, checklist: true },
      }),
    ]);

    const statusCounts: Record<string, number> = Object.fromEntries(
      JOB_STATUS_OPTIONS.map((o) => [o.value, jobs.filter((j) => j.status === o.value).length]),
    );

    const latest = latestPerJobResume(analyses);
    const bestPerJob = new Map<number, (typeof analyses)[number]>();
    latest.forEach((a) => {
      const cur = bestPerJob.get(a.jobId);
      if (!cur || a.score > cur.score) bestPerJob.set(a.jobId, a);
    });
    const verdictCounts: Record<string, number> = { APPLY: 0, CONSIDER: 0, SKIP: 0 };
    for (const a of bestPerJob.values()) {
      verdictCounts[a.verdict] = (verdictCounts[a.verdict] ?? 0) + 1;
    }
    const bestScores = [...bestPerJob.values()].map((a) => a.score);
    const avgBestScore = bestScores.length
      ? Math.round(bestScores.reduce((sum, s) => sum + s, 0) / bestScores.length)
      : null;

    const trackName = new Map(resumes.map((r) => [r.id, r.trackName]));
    const byTrack = new Map<string, { date: string; score: number }[]>();
    for (const a of analyses) {
      const track = trackName.get(a.resumeId) ?? "Unknown";
      if (!byTrack.has(track)) byTrack.set(track, []);
      byTrack.get(track)!.push({ date: a.createdAt.toISOString(), score: a.score });
    }
    const timeline = [...byTrack.entries()].map(([track, points]) => ({ track, points }));

    const gapCounts = new Map<string, number>();
    for (const a of latest.values()) {
      const items = (a.checklist as ChecklistLike[] | null) ?? [];
      for (const item of items) {
        if (item.status !== "MET") {
          const text = normalizeGap(item.requirement);
          if (text) gapCounts.set(text, (gapCounts.get(text) ?? 0) + 1);
        }
      }
    }
    const topGaps = [...gapCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 5)
      .map(([text, count]) => ({ text, count }));

    const jobInfo = new Map(jobs.map((j) => [j.id, j]));
    const recentRuns = [...analyses]
      .reverse()
      .slice(0, 8)
      .map((a) => {
        const job = jobInfo.get(a.jobId);
        return {
          id: a.id,
          jobId: a.jobId,
          roleTitle: job?.roleTitle ?? "Unknown job",
          companyName: job?.company.name ?? "",
          resumeTrack: trackName.get(a.resumeId) ?? "Unknown",
          score: a.score,
          verdict: a.verdict,
          source: a.source,
          model: a.model,
          createdAt: a.createdAt,
        };
      });

    return Response.json({
      totals: {
        jobs: jobs.length,
        analyzedJobs: bestPerJob.size,
        resumes: resumes.length,
        analyses: analyses.length,
        offers: statusCounts.OFFER ?? 0,
        avgBestScore,
      },
      statusCounts,
      verdictCounts,
      timeline,
      topGaps,
      recentRuns,
    });
  } catch (err) {
    console.error("GET /api/dashboard failed:", err);
    return errorResponse(500, "Failed to load dashboard.");
  }
}
