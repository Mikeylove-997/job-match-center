import { db } from "@/lib/db";
import { toCsv } from "@/lib/csv";
import { errorResponse } from "@/lib/http";
import { JOB_STATUS_VALUES, jobStatusLabel, type JobStatusValue } from "@/lib/status";

function dateOnly(value: Date | null): string {
  return value ? value.toISOString().slice(0, 10) : "";
}

function verdictLabel(verdict: string): string {
  return verdict === "APPLY" ? "Apply" : verdict === "CONSIDER" ? "Consider" : "Skip";
}

const HEADERS = [
  "Company",
  "Role title",
  "Status",
  "Location",
  "Link",
  "Added",
  "Applied date",
  "Applied resume",
  "Best score",
  "Best verdict",
  "Best resume",
  "Strengths to emphasize",
  "Runs",
  "Notes",
];

export async function GET(req: Request) {
  const statusFilter = new URL(req.url).searchParams.get("status");
  if (statusFilter && !JOB_STATUS_VALUES.includes(statusFilter as JobStatusValue)) {
    return errorResponse(400, "Invalid status filter.");
  }

  try {
    const [jobs, analyses] = await Promise.all([
      db.jobPosting.findMany({
        where: statusFilter ? { status: statusFilter as JobStatusValue } : undefined,
        include: { company: true, appliedResume: { select: { trackName: true } } },
        orderBy: { createdAt: "desc" },
      }),
      db.matchAnalysis.findMany({
        select: {
          jobId: true,
          resumeId: true,
          score: true,
          verdict: true,
          strengths: true,
          createdAt: true,
          resume: { select: { trackName: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    if (jobs.length === 0) {
      return Response.json({
        message:
          statusFilter === "READY_TO_APPLY"
            ? "No jobs are Ready to apply yet — nothing to export."
            : "No jobs to export yet.",
      });
    }

    const latest = new Map<string, (typeof analyses)[number]>();
    for (const a of analyses) {
      latest.set(`${a.jobId}:${a.resumeId}`, a);
    }
    const runCounts = new Map<number, number>();
    for (const a of analyses) {
      runCounts.set(a.jobId, (runCounts.get(a.jobId) ?? 0) + 1);
    }

    const rows = jobs.map((job) => {
      const candidates = [...latest.values()].filter((a) => a.jobId === job.id);
      let best: (typeof analyses)[number] | null = null;
      for (const c of candidates) {
        if (!best || c.score > best.score || (c.score === best.score && c.createdAt > best.createdAt)) {
          best = c;
        }
      }
      const strengths = best ? ((best.strengths as string[] | null) ?? []).slice(0, 3).join("; ") : "";
      return [
        job.company.name,
        job.roleTitle,
        jobStatusLabel(job.status),
        job.location ?? "",
        job.link ?? "",
        dateOnly(job.createdAt),
        dateOnly(job.appliedDate),
        job.appliedResume?.trackName ?? "",
        best ? best.score : "",
        best ? verdictLabel(best.verdict) : "",
        best ? best.resume.trackName : "",
        strengths,
        runCounts.get(job.id) ?? 0,
        job.notes ?? "",
      ];
    });

    const csv = toCsv(HEADERS, rows);
    const filename =
      statusFilter === "READY_TO_APPLY"
        ? `jobs-ready-to-apply-${new Date().toISOString().slice(0, 10)}.csv`
        : `jobs-export-${new Date().toISOString().slice(0, 10)}.csv`;

    return new Response(`\uFEFF${csv}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    console.error("GET /api/jobs/export failed:", err);
    return errorResponse(500, "Failed to export jobs.");
  }
}
