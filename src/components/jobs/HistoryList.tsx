"use client";

import { useState } from "react";
import { ChecklistTable } from "@/components/jobs/ChecklistTable";
import { SourceBadge, VerdictBadge } from "@/components/jobs/Badges";
import type { HistoryRun } from "@/components/jobs/types";

export function HistoryList({ runs }: { runs: HistoryRun[] }) {
  const [expandedId, setExpandedId] = useState<number | null>(null);

  return (
    <ul className="space-y-2">
      {runs.map((run) => (
        <li key={run.id} className="rounded-lg border border-zinc-800 bg-zinc-900">
          <button
            type="button"
            onClick={() => setExpandedId((cur) => (cur === run.id ? null : run.id))}
            className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left hover:bg-zinc-800/50"
          >
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-medium text-zinc-100">
                {new Date(run.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </span>
              <span className="text-xs text-zinc-400">{run.resumeTrack}</span>
              <span className="rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-xs font-medium text-zinc-100">
                {run.score}
              </span>
              <VerdictBadge verdict={run.verdict} />
              <SourceBadge source={run.source} model={run.model} />
            </div>
            <div className="flex items-center gap-3">
              {run.resumeUpdatedSince && (
                <span className="text-xs text-amber-400" title="The resume was edited after this run — its checklist may be outdated.">
                  Resume updated since this run
                </span>
              )}
              <span className="text-xs text-zinc-500">{expandedId === run.id ? "Hide" : "Details"}</span>
            </div>
          </button>
          {expandedId === run.id && (
            <div className="border-t border-zinc-800 px-4 py-4">
              <ChecklistTable checklist={run.checklist} />
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div>
                  <h4 className="text-xs font-medium uppercase tracking-wide text-green-400">Strengths</h4>
                  <ul className="mt-2 space-y-1.5">
                    {run.strengths.map((s) => (
                      <li key={s} className="text-xs leading-5 text-zinc-300">
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="text-xs font-medium uppercase tracking-wide text-red-400">Gaps</h4>
                  <ul className="mt-2 space-y-1.5">
                    {run.gaps.map((g) => (
                      <li key={g} className="text-xs leading-5 text-zinc-300">
                        {g}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="text-xs font-medium uppercase tracking-wide text-blue-400">Fixes</h4>
                  <ul className="mt-2 space-y-1.5">
                    {run.fixes.map((f) => (
                      <li key={f} className="text-xs leading-5 text-zinc-300">
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
