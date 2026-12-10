import Link from "next/link";
import { ScoreDelta, StatusBadge, VerdictBadge } from "@/components/jobs/Badges";
import type { JobSummary } from "@/components/jobs/types";

export function JobRow({ job }: { job: JobSummary }) {
  return (
    <Link
      href={`/jobs/${job.id}`}
      className="block rounded-lg border border-zinc-800 bg-zinc-900 p-4 transition-colors hover:border-zinc-600"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-zinc-100">{job.roleTitle}</p>
          <p className="mt-0.5 truncate text-xs text-zinc-500">
            {job.company.name}
            {job.location ? ` · ${job.location}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {job.best ? (
            <>
              <span className="rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-100">
                {job.best.score}
              </span>
              <ScoreDelta score={job.best.score} prevScore={job.best.prevScore} />
              <VerdictBadge verdict={job.best.verdict} />
            </>
          ) : (
            <span className="text-xs text-zinc-500">Not analyzed yet</span>
          )}
          <StatusBadge status={job.status} />
        </div>
      </div>
    </Link>
  );
}
