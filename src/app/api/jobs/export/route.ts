import { db } from "@/lib/db";
import { toCsv } from "@/lib/csv";
import { errorResponse } from "@/lib/http";
import { jobStatusLabel } from "@/lib/status";

function dateOnly(value: Date | null): string {
  return value ? value.toISOString().slice(0, 10) : "";
}

export async function GET() {
  try {
    const [jobs, analyses] = await Promise.all([
      db.jobPosting.findMany({
        include: { company: true, appliedResume: { select: { trackName: true } } },
        orderBy: { createdAt: "desc" },
      }),
      db.matchAnalysis.findMany({
        select: { jobId: true, resumeId: true, score: true, verdict: true, createdAt: true, resume: { select: { trackName: true } } },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    const latest = new Map<string, (typeof analyses)[number]>();
    for (const a of analyses) {
      latest.set(`${a.jobId}:${a.resumeId}`, a);
    }

    const rows = jobs.map((job) => {
      const candidates = [...latest.values()].filter((a) => a.jobId === job.id);
      let best: (typeof analyses)[number] | null = null;
      for (const c of candidates) {
        if (!best || c.score > best.score || (c.score === best.score && c.createdAt > best.createdAt)) {
          best = c;
        }
      }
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
        best ? jobStatusLabel(best.verdict) : "",
        best ? best.resume.trackName : "",
        candidates.length,
        job.notes ?? "",
      ];
    });

    const csv = toCsv(
      ["Company", "Role title", "Status", "Location", "Link", "Added", "Applied date", "Applied resume", "Best score", "Best verdict", "Best resume", "Runs", "Notes"],
      rows,
    );

    return new Response(`\uFEFF${csv}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="jobs-export-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (err) {
    console.error("GET /api/jobs/export failed:", err);
    return errorResponse(500, "Failed to export jobs.");
  }
}
