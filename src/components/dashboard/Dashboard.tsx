"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SourceBadge, VerdictBadge } from "@/components/jobs/Badges";
import { EmptyState } from "@/components/ui/EmptyState";
import type { DashboardData } from "@/components/dashboard/types";
import { JOB_STATUS_OPTIONS } from "@/lib/status";

const LINE_COLORS = ["#60a5fa", "#4ade80", "#fbbf24", "#f87171", "#c084fc"];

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

  const { totals, statusCounts, verdictCounts, timeline, topGaps, recentRuns } = data;
  const pipelineData = JOB_STATUS_OPTIONS.map((o) => ({ status: o.label, count: statusCounts[o.value] ?? 0 }));

  const allDates = [...new Set(timeline.flatMap((t) => t.points.map((p) => p.date)))].sort();
  const trackByDate = timeline.map((t) => {
    const byDate = new Map<string, number>();
    for (const p of t.points) byDate.set(p.date, p.score);
    return { track: t.track, byDate };
  });
  const timelineRows = allDates.map((date) => {
    const row: Record<string, string | number | null> = { date };
    for (const { track, byDate } of trackByDate) {
      row[track] = byDate.has(date) ? (byDate.get(date) as number) : null;
    }
    return row;
  });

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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Tile label="Jobs" value={totals.jobs} hint={`${totals.analyzedJobs} analyzed`} />
            <Tile label="Resumes" value={totals.resumes} hint="versions tracked" />
            <Tile label="Runs" value={totals.analyses} hint="saved analyses" />
            <Tile
              label="Avg best score"
              value={totals.avgBestScore ?? "—"}
              hint="best resume per job"
            />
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
                    <Tooltip
                      cursor={{ fill: "#18181b" }}
                      contentStyle={{ background: "#18181b", border: "1px solid #3f3f46", borderRadius: 8, color: "#f4f4f5" }}
                    />
                    <Bar dataKey="count" name="Jobs" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={40} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
              <h2 className="text-base font-semibold text-zinc-100">Score timeline</h2>
              <p className="mt-1 text-xs text-zinc-500">Every saved run, colored by resume version.</p>
              <div className="mt-4 h-64">
                {timeline.length === 0 ? (
                  <p className="flex h-full items-center justify-center text-sm text-zinc-500">
                    Run an analysis to start the timeline.
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={timelineRows} margin={{ top: 4, right: 8, bottom: 4, left: -20 }}>
                      <CartesianGrid stroke="#27272a" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tickFormatter={dayLabel}
                        tick={{ fill: "#a1a1aa", fontSize: 11 }}
                        tickLine={false}
                        axisLine={{ stroke: "#3f3f46" }}
                        minTickGap={40}
                      />
                      <YAxis domain={[0, 100]} tick={{ fill: "#a1a1aa", fontSize: 11 }} tickLine={false} axisLine={false} />
                      <Tooltip
                        contentStyle={{ background: "#18181b", border: "1px solid #3f3f46", borderRadius: 8, color: "#f4f4f5" }}
                        labelFormatter={(l) => dayLabel(String(l))}
                      />
                      <Legend wrapperStyle={{ fontSize: 12, color: "#a1a1aa" }} />
                      {timeline.map((t, i) => (
                        <Line
                          key={t.track}
                          type="monotone"
                          dataKey={t.track}
                          stroke={LINE_COLORS[i % LINE_COLORS.length]}
                          strokeWidth={2}
                          dot={{ r: 2 }}
                          connectNulls
                          isAnimationActive={false}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>
          </div>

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
