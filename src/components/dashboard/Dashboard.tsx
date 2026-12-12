"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SourceBadge, VerdictBadge } from "@/components/jobs/Badges";
import { EmptyState } from "@/components/ui/EmptyState";
import type { DashboardData } from "@/components/dashboard/types";
import { JOB_STATUS_OPTIONS } from "@/lib/status";

function dayLabel(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function Tile({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 px-5 py-4">
      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-zinc-100">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}

function rateLabel(r: number | null): string {
  return r === null ? "—" : `${r}%`;
}

const tooltipStyle = {
  background: "#18181b",
  border: "1px solid #3f3f46",
  borderRadius: 8,
  color: "#f4f4f5",
};

function RateTable({
  rows,
  labelHeader,
}: {
  rows: { label: string; applied: number; interviewReached: number; rate: number | null }[];
  labelHeader: string;
}) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs uppercase tracking-wide text-zinc-500">
          <th className="pb-2 font-medium">{labelHeader}</th>
          <th className="pb-2 text-right font-medium">Applied</th>
          <th className="pb-2 text-right font-medium">Reached</th>
          <th className="pb-2 text-right font-medium">Rate</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label} className="border-t border-zinc-800">
            <td className="py-2 text-zinc-300">{row.label}</td>
            <td className="py-2 text-right text-zinc-400">{row.applied}</td>
            <td className="py-2 text-right text-zinc-400">{row.interviewReached}</td>
            <td className={`py-2 text-right font-medium ${row.rate === null ? "text-zinc-500" : "text-zinc-100"}`}>
              {rateLabel(row.rate)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/dashboard")
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? "Failed to load dashboard.");
        if (!cancelled) setData(body);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (failed) {
    return (
      <EmptyState
        title="Couldn't load the dashboard"
        message="Something went wrong talking to the server. Refresh to try again."
      />
    );
  }
  if (!data) {
    return <p className="py-12 text-center text-sm text-zinc-500">Loading dashboard…</p>;
  }

  const { totals, statusCounts, verdictCounts, avgByTrack, interviewStats, weeklyAdds, topGaps, recentRuns } = data;
  const pipelineData = JOB_STATUS_OPTIONS.map((o) => ({ status: o.label, count: statusCounts[o.value] ?? 0 }));
  const avgTrackData = avgByTrack.map((t) => ({ track: t.track, avg: t.avg ?? 0, runs: t.runs }));
  const weeklyData = weeklyAdds.map((w) => ({ week: dayLabel(w.week), count: w.count }));
  const interview = interviewStats;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <Link
          href="/jobs/new"
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500"
        >
          Add &amp; analyze
        </Link>
      </div>

      {totals.jobs === 0 ? (
        <EmptyState
          title="No jobs yet"
          message="Add your first job to see the pipeline light up."
          action={
            <Link
              href="/jobs/new"
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500"
            >
              Add your first job
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Tile label="Jobs" value={totals.jobs} hint={`${totals.analyzedJobs} analyzed`} />
            <Tile label="Applied" value={totals.applied} hint="in the pipeline" />
            <Tile label="Resumes" value={totals.resumes} hint="versions tracked" />
            <Tile label="Runs" value={totals.analyses} hint="saved analyses" />
            <Tile label="Avg best score" value={totals.avgBestScore ?? "—"} hint="best resume per job" />
            <Tile label="Offers" value={totals.offers} hint="keep the streak" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
              <h2 className="text-base font-semibold text-zinc-100">Pipeline</h2>
              <p className="mt-1 text-xs text-zinc-500">
                {verdictCounts.APPLY} apply · {verdictCounts.CONSIDER} consider · {verdictCounts.SKIP} skip
                <span className="text-zinc-600"> (best resume per job)</span>
              </p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pipelineData} margin={{ top: 4, right: 4, bottom: 4, left: -20 }}>
                    <CartesianGrid stroke="#27272a" vertical={false} />
                    <XAxis
                      dataKey="status"
                      tick={{ fill: "#a1a1aa", fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: "#3f3f46" }}
                      interval={0}
                      angle={-30}
                      textAnchor="end"
                      height={50}
                    />
                    <YAxis allowDecimals={false} tick={{ fill: "#a1a1aa", fontSize: 11 }} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: "#18181b" }} contentStyle={tooltipStyle} />
                    <Bar dataKey="count" name="Jobs" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={40} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
              <h2 className="text-base font-semibold text-zinc-100">Average score by resume version</h2>
              <p className="mt-1 text-xs text-zinc-500">Each job&apos;s latest run, averaged per version.</p>
              <div className="mt-4 h-64">
                {avgTrackData.length === 0 ? (
                  <p className="flex h-full items-center justify-center text-sm text-zinc-500">
                    Run an analysis to compare resume versions.
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={avgTrackData} margin={{ top: 4, right: 4, bottom: 4, left: -20 }}>
                      <CartesianGrid stroke="#27272a" vertical={false} />
                      <XAxis
                        dataKey="track"
                        tick={{ fill: "#a1a1aa", fontSize: 11 }}
                        tickLine={false}
                        axisLine={{ stroke: "#3f3f46" }}
                      />
                      <YAxis domain={[0, 100]} tick={{ fill: "#a1a1aa", fontSize: 11 }} tickLine={false} axisLine={false} />
                      <Tooltip
                        cursor={{ fill: "#18181b" }}
                        contentStyle={tooltipStyle}
                        formatter={(value, _name, item) => [
                          `${value} (${item.payload.runs} ${item.payload.runs === 1 ? "run" : "runs"})`,
                          "Avg score",
                        ]}
                      />
                      <Bar dataKey="avg" name="Avg score" fill="#4ade80" radius={[4, 4, 0, 0]} maxBarSize={56} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>
          </div>

          <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
            <h2 className="text-base font-semibold text-zinc-100">Interview insights</h2>
            {interview.applied === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed border-zinc-800 bg-zinc-950/50 px-6 py-8 text-center">
                <p className="text-sm text-zinc-400">No applications yet.</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Move a job to Applied and interview rates will show up here once decisions come in.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-6">
                <div className="flex flex-wrap items-center gap-6">
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-5 py-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Interview rate</p>
                    <p className="mt-1 text-3xl font-semibold text-zinc-100">{rateLabel(interview.rate)}</p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {interview.interviewReached} of {interview.applied} applied{" "}
                      {interview.applied === 1 ? "job" : "jobs"} reached Interview or Offer
                    </p>
                  </div>
                  <p className="max-w-sm text-xs leading-5 text-zinc-500">
                    Based on current job statuses: a job counts as applied once it reaches Applied, and as an
                    interview once it reaches Interview or Offer. Rejected jobs count as applied.
                  </p>
                </div>
                <div className="grid gap-6 lg:grid-cols-2">
                  <div>
                    <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">
                      By resume version (assigned via applied resume)
                    </h3>
                    <RateTable
                      labelHeader="Resume"
                      rows={interview.byResume.map((r) => ({
                        label: r.track,
                        applied: r.applied,
                        interviewReached: r.interviewReached,
                        rate: r.rate,
                      }))}
                    />
                  </div>
                  <div>
                    <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">
                      By best match score
                    </h3>
                    <RateTable
                      labelHeader="Score range"
                      rows={interview.byScoreRange.map((r) => ({
                        label: r.range,
                        applied: r.applied,
                        interviewReached: r.interviewReached,
                        rate: r.rate,
                      }))}
                    />
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
            <h2 className="text-base font-semibold text-zinc-100">Jobs added per week</h2>
            <p className="mt-1 text-xs text-zinc-500">New postings by the week they were added.</p>
            <div className="mt-4 h-40">
              {weeklyData.length === 0 ? (
                <p className="flex h-full items-center justify-center text-sm text-zinc-500">No jobs yet.</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyData} margin={{ top: 4, right: 4, bottom: 4, left: -20 }}>
                    <CartesianGrid stroke="#27272a" vertical={false} />
                    <XAxis
                      dataKey="week"
                      tick={{ fill: "#a1a1aa", fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: "#3f3f46" }}
                      minTickGap={20}
                    />
                    <YAxis allowDecimals={false} tick={{ fill: "#a1a1aa", fontSize: 11 }} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: "#18181b" }} contentStyle={tooltipStyle} />
                    <Bar dataKey="count" name="Jobs" fill="#60a5fa" radius={[4, 4, 0, 0]} maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
              <h2 className="text-base font-semibold text-zinc-100">Top recurring gaps</h2>
              <p className="mt-1 text-xs text-zinc-500">Unmet requirements from the latest runs.</p>
              {topGaps.length === 0 ? (
                <p className="mt-4 text-sm text-zinc-500">Nothing missing — every requirement is covered.</p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {topGaps.map((g) => (
                    <li key={g.text} className="flex items-start justify-between gap-3">
                      <span className="text-sm leading-6 text-zinc-300">{g.text}</span>
                      <span className="shrink-0 rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-xs font-medium text-zinc-300">
                        {g.count}×
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
              <h2 className="text-base font-semibold text-zinc-100">Recent runs</h2>
              <p className="mt-1 text-xs text-zinc-500">The latest analyses across all jobs.</p>
              {recentRuns.length === 0 ? (
                <p className="mt-4 text-sm text-zinc-500">No runs yet.</p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {recentRuns.map((run) => (
                    <li key={run.id} className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <Link href={`/jobs/${run.jobId}`} className="block truncate text-sm text-zinc-200 hover:text-blue-300">
                          {run.roleTitle}
                          <span className="text-zinc-500"> · {run.companyName}</span>
                        </Link>
                        <p className="text-xs text-zinc-500">
                          {run.resumeTrack} · {dayLabel(run.createdAt)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="text-sm font-medium text-zinc-100">{run.score}</span>
                        <VerdictBadge verdict={run.verdict} />
                        <SourceBadge source={run.source} model={run.model} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
