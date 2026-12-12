import { JobStatus } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { errorResponse } from "@/lib/http";
import { latestPerJobResume } from "@/lib/match-stats";
import { JOB_STATUS_OPTIONS } from "@/lib/status";

type ChecklistLike = { requirement: string; status: string };

type ResumeGroupRow = { appliedResumeId: number | null; _count: { _all: number } };

const APPLIED_STATUSES: JobStatus[] = ["APPLIED", "INTERVIEW", "OFFER", "REJECTED"];
const INTERVIEW_STATUSES: JobStatus[] = ["INTERVIEW", "OFFER"];

const SCORE_RANGES = [
  { label: "Under 50", min: 0, max: 49 },
  { label: "50–74", min: 50, max: 74 },
  { label: "75+", min: 75, max: 100 },
];

function normalizeGap(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").replace(/[.:;]$/, "").trim();
}

function rate(part: number, whole: number): number | null {
  return whole === 0 ? null : Math.round((100 * part) / whole);
}

export async function GET() {
  try {
    const [jobs, resumes, analyses, appliedByResumeRaw, interviewByResumeRaw, weeklyRows] = await Promise.all([
      db.jobPosting.findMany({
        select: { id: true, roleTitle: true, status: true, createdAt: true, company: { select: { name: true } } },
      }),
      db.resumeVersion.findMany({ select: { id: true, trackName: true } }),
      db.matchAnalysis.findMany({
        orderBy: { createdAt: "asc" },
        select: { id: true, jobId: true, resumeId: true, score: true, verdict: true, source: true, model: true, createdAt: true, checklist: true },
      }),
      db.jobPosting.groupBy({
        by: ["appliedResumeId"],
        where: { appliedResumeId: { not: null }, status: { in: APPLIED_STATUSES } },
        _count: { _all: true },
      }),
      db.jobPosting.groupBy({
        by: ["appliedResumeId"],
        where: { appliedResumeId: { not: null }, status: { in: INTERVIEW_STATUSES } },
        _count: { _all: true },
      }),
      db.$queryRaw<{ week: Date; count: number }[]>`
        SELECT date_trunc('week', "createdAt") AS week, COUNT(*)::int AS count
        FROM "JobPosting"
        GROUP BY 1
        ORDER BY 1
      `,
    ]);

    const appliedByResume = appliedByResumeRaw as unknown as ResumeGroupRow[];
    const interviewByResume = interviewByResumeRaw as unknown as ResumeGroupRow[];

    const statusCounts: Record<string, number> = Object.fromEntries(
      JOB_STATUS_OPTIONS.map((o) => [o.value, jobs.filter((j) => j.status === o.value).length]),
    );
    const appliedJobs = jobs.filter((j) => APPLIED_STATUSES.includes(j.status));
    const interviewReachedJobs = appliedJobs.filter((j) => INTERVIEW_STATUSES.includes(j.status));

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
    const avgByTrack = resumes
      .map((r) => {
        const scores = [...latest.values()].filter((a) => a.resumeId === r.id).map((a) => a.score);
        return {
          track: r.trackName,
          runs: scores.length,
          avg: scores.length ? Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length) : null,
        };
      })
      .filter((t) => t.runs > 0)
      .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0));

    const appliedCountByResume = new Map<number, number>();
    for (const row of appliedByResume) {
      if (row.appliedResumeId != null) appliedCountByResume.set(row.appliedResumeId, row._count._all);
    }
    const interviewCountByResume = new Map<number, number>();
    for (const row of interviewByResume) {
      if (row.appliedResumeId != null) interviewCountByResume.set(row.appliedResumeId, row._count._all);
    }    const byResume = resumes.map((r) => {
      const applied = appliedCountByResume.get(r.id) ?? 0;
      const reached = interviewCountByResume.get(r.id) ?? 0;
      return { track: r.trackName, applied, interviewReached: reached, rate: rate(reached, applied) };
    });

    const appliedIds = appliedJobs.map((j) => j.id);
    const bestByJob = appliedIds.length
      ? await db.matchAnalysis.groupBy({ by: ["jobId"], where: { jobId: { in: appliedIds } }, _max: { score: true } })
      : [];
    const bestScoreByJob = new Map<number, number>();
    for (const row of bestByJob) {
      if (row._max.score != null) bestScoreByJob.set(row.jobId, row._max.score);
    }
    const jobStatusById = new Map(appliedJobs.map((j) => [j.id, j.status]));
    const byScoreRange = SCORE_RANGES.map((range) => {
      const jobIdsInRange = appliedIds.filter((id) => {
        const score = bestScoreByJob.get(id);
        return score !== undefined && score >= range.min && score <= range.max;
      });
      const reached = jobIdsInRange.filter((id) => {
        const status = jobStatusById.get(id);
        return status === "INTERVIEW" || status === "OFFER";
      }).length;
      return { range: range.label, applied: jobIdsInRange.length, interviewReached: reached, rate: rate(reached, jobIdsInRange.length) };
    });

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
        applied: appliedJobs.length,
        resumes: resumes.length,
        analyses: analyses.length,
        offers: statusCounts.OFFER ?? 0,
        avgBestScore,
      },
      statusCounts,
      verdictCounts,
      avgByTrack,
      interviewStats: {
        applied: appliedJobs.length,
        interviewReached: interviewReachedJobs.length,
        rate: rate(interviewReachedJobs.length, appliedJobs.length),
        byResume,
        byScoreRange,
      },
      weeklyAdds: weeklyRows.map((row) => ({ week: row.week.toISOString(), count: row.count })),
      topGaps,
      recentRuns,
    });
  } catch (err) {
    console.error("GET /api/dashboard failed:", err);
    return errorResponse(500, "Failed to load dashboard.");
  }
}
