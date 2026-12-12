import { ChecklistTable } from "@/components/jobs/ChecklistTable";
import { SourceBadge, VerdictBadge } from "@/components/jobs/Badges";
import type { JobMatch } from "@/components/jobs/types";

function scoreTone(score: number): string {
  if (score >= 75) return "border-green-700 bg-green-950 text-green-300";
  if (score >= 50) return "border-amber-700 bg-amber-950 text-amber-300";
  return "border-red-700 bg-red-950 text-red-300";
}

export function MatchCard({ match, isBestFit }: { match: JobMatch; isBestFit: boolean }) {
  return (
    <div
      className={`rounded-lg border bg-zinc-900 p-5 ${
        isBestFit ? "border-blue-500 ring-1 ring-blue-500" : "border-zinc-800"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold text-zinc-100">{match.resumeTrack}</h3>
            {isBestFit && (
              <span className="rounded bg-blue-600 px-2 py-0.5 text-[11px] font-medium text-white">Best fit</span>
            )}
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            Run {new Date(match.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <span className={`rounded-md border px-3 py-1 text-lg font-semibold ${scoreTone(match.score)}`}>
            {match.score}
          </span>
          <div className="flex items-center gap-1.5">
            <VerdictBadge verdict={match.verdict} />
            <SourceBadge source={match.source} model={match.model} />
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-md border border-zinc-800 bg-zinc-950/60 p-3">
        <ChecklistTable checklist={match.checklist} />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div>
          <h4 className="text-xs font-medium uppercase tracking-wide text-green-400">Strengths</h4>
          <ul className="mt-2 space-y-1.5">
            {match.strengths.length === 0 && <li className="text-xs text-zinc-600">None found.</li>}
            {match.strengths.map((s) => (
              <li key={s} className="text-xs leading-5 text-zinc-300">
                {s}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="text-xs font-medium uppercase tracking-wide text-red-400">Gaps</h4>
          <ul className="mt-2 space-y-1.5">
            {match.gaps.length === 0 && <li className="text-xs text-zinc-600">None.</li>}
            {match.gaps.map((g) => (
              <li key={g} className="text-xs leading-5 text-zinc-300">
                {g}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="text-xs font-medium uppercase tracking-wide text-blue-400">Fixes</h4>
          <ul className="mt-2 space-y-1.5">
            {match.fixes.length === 0 && <li className="text-xs text-zinc-600">Nothing to fix.</li>}
            {match.fixes.map((f) => (
              <li key={f} className="text-xs leading-5 text-zinc-300">
                {f}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
