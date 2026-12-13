"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { JobRow } from "@/components/jobs/JobRow";
import type { JobSummary } from "@/components/jobs/types";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { JOB_STATUS_OPTIONS, jobStatusLabel } from "@/lib/status";

export default function JobsPage() {
  const toast = useToast();
  const [jobs, setJobs] = useState<JobSummary[] | null>(null);
  const [filter, setFilter] = useState<string>("ALL");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/jobs")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Failed to load jobs.");
        if (!cancelled) setJobs(data.jobs);
      })
      .catch((err) => {
        if (cancelled) return;
        toast(err instanceof Error ? err.message : "Failed to load jobs.", "error");
        setJobs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [toast]);

  const filtered = useMemo(() => {
    if (!jobs) return null;
    return filter === "ALL" ? jobs : jobs.filter((j) => j.status === filter);
  }, [jobs, filter]);

  async function exportCsv(url: string, prefix: string, emptyMessage: string) {
    try {
      const res = await fetch(url);
      const type = res.headers.get("content-type") ?? "";
      if (type.includes("application/json")) {
        const body = await res.json().catch(() => null);
        toast(body?.message ?? body?.error ?? emptyMessage, "error");
        return;
      }
      const blob = await res.blob();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `${prefix}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(link.href);
    } catch {
      toast(emptyMessage, "error");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Jobs</h1>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() =>
              exportCsv(
                "/api/jobs/export?status=READY_TO_APPLY",
                "jobs-ready-to-apply",
                "No jobs are Ready to apply yet — nothing to export.",
              )
            }
          >
            Export ready-to-apply
          </Button>
          <Button
            variant="secondary"
            onClick={() => exportCsv("/api/jobs/export", "jobs-export", "No jobs to export yet.")}
          >
            Export all jobs
          </Button>
          <Link href="/jobs/new">
            <Button>Add &amp; analyze</Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {[{ value: "ALL", label: "All" }, ...JOB_STATUS_OPTIONS].map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setFilter(opt.value)}
            className={
              filter === opt.value
                ? "rounded-md bg-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-100"
                : "rounded-md border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
            }
          >
            {opt.value === "ALL" ? "All" : jobStatusLabel(opt.value)}
          </button>
        ))}
      </div>

      {filtered === null ? (
        <p className="py-12 text-center text-sm text-zinc-500">Loading jobs…</p>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={filter === "ALL" ? "No jobs yet" : `No ${jobStatusLabel(filter).toLowerCase()} jobs`}
          message={
            filter === "ALL"
              ? "Paste your first job posting and the matcher will score it against every resume version."
              : "Try a different status filter."
          }
          action={
            filter === "ALL" ? (
              <Link href="/jobs/new">
                <Button>Add your first job</Button>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((job) => (
            <JobRow key={job.id} job={job} />
          ))}
        </div>
      )}
    </div>
  );
}
