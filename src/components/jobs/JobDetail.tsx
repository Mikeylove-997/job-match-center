"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ScoreDelta, StatusBadge } from "@/components/jobs/Badges";
import { JobForm, type JobFormValues } from "@/components/jobs/JobForm";
import { HistoryList } from "@/components/jobs/HistoryList";
import { MatchCard } from "@/components/jobs/MatchCard";
import type { JobDetailData } from "@/components/jobs/types";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { JOB_STATUS_OPTIONS, jobStatusLabel } from "@/lib/status";

const selectClasses =
  "rounded-md border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm text-zinc-100 focus:border-blue-500 focus:outline-none";

export function JobDetail({ id }: { id: number }) {
  const toast = useToast();
  const router = useRouter();
  const [data, setData] = useState<JobDetailData | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);
  const [notes, setNotes] = useState("");
  const [notesSaving, setNotesSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [descriptionEdited, setDescriptionEdited] = useState(false);
  const [resumes, setResumes] = useState<{ id: number; trackName: string }[]>([]);
  const [selectedResumeIds, setSelectedResumeIds] = useState<number[]>([]);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/jobs/${id}`)
      .then(async (res) => {
        const body = await res.json();
        if (res.status === 404) {
          if (!cancelled) setNotFound(true);
          return;
        }
        if (!res.ok) throw new Error(body.error ?? "Failed to load job.");
        if (!cancelled) {
          setData(body);
          setNotes(body.job.notes ?? "");
        }
      })
      .catch((err) => {
        if (cancelled) return;
        toast(err instanceof Error ? err.message : "Failed to load job.", "error");
        setNotFound(true);
      });
    return () => {
      cancelled = true;
    };
  }, [id, toast]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/resumes")
      .then(async (res) => {
        const body = await res.json();
        if (res.ok && !cancelled) {
          const options = body.resumes.map((r: { id: number; trackName: string }) => ({
            id: r.id,
            trackName: r.trackName,
          }));
          setResumes(options);
          setSelectedResumeIds(options.map((r: { id: number }) => r.id));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function runAnalysis() {
    if (selectedResumeIds.length === 0) {
      toast("Pick at least one resume.", "error");
      return;
    }
    setAnalyzing(true);
    try {
      const res = await fetch(`/api/jobs/${id}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeIds: selectedResumeIds }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Analysis failed.");
      toast(body.note ?? "Analysis complete.");
      setDescriptionEdited(false);
      const refreshed = await fetch(`/api/jobs/${id}`);
      if (refreshed.ok) {
        const fresh = await refreshed.json();
        setData(fresh);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : "Analysis failed.", "error");
    } finally {
      setAnalyzing(false);
    }
  }

  async function patchJob(payload: Record<string, unknown>, successMessage: string) {
    const res = await fetch(`/api/jobs/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error ?? "Failed to update job.");
    setData((cur) => (cur ? { ...cur, job: body.job } : cur));
    toast(successMessage);
    return body;
  }

  async function saveEdits(values: JobFormValues) {
    setSavingEdit(true);
    try {
      const body = await patchJob(
        {
          companyName: values.companyName,
          roleTitle: values.roleTitle,
          link: values.link.trim(),
          location: values.location.trim(),
          description: values.description,
        },
        "Job updated.",
      );
      if (body.descriptionChanged) setDescriptionEdited(true);
      setEditing(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to update job.", "error");
    } finally {
      setSavingEdit(false);
    }
  }

  if (notFound) {
    return (
      <EmptyState
        title="Job not found"
        message="This job was deleted or never existed."
        action={<Button onClick={() => router.push("/jobs")}>Back to jobs</Button>}
      />
    );
  }

  if (!data) {
    return <p className="py-12 text-center text-sm text-zinc-500">Loading job…</p>;
  }

  const { job, matches, history } = data;
  const best = matches[0] ?? null;

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
              {job.company.name}
              {job.company.industry ? ` · ${job.company.industry}` : ""}
              {job.company.location ? ` · ${job.company.location}` : ""}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-100">{job.roleTitle}</h1>
            <p className="mt-1 text-sm text-zinc-500">
              {job.location ?? "No location"}
              {job.link && (
                <>
                  {" · "}
                  <a
                    href={job.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-400 hover:text-blue-300"
                  >
                    View posting
                  </a>
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <select
              aria-label="Job status"
              value={job.status}
              disabled={statusSaving}
              className={selectClasses}
              onChange={async (e) => {
                const next = e.target.value;
                setStatusSaving(true);
                try {
                  await patchJob({ status: next }, `Status updated to ${jobStatusLabel(next)}.`);
                } catch (err) {
                  toast(err instanceof Error ? err.message : "Failed to update status.", "error");
                } finally {
                  setStatusSaving(false);
                }
              }}
            >
              {JOB_STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              Delete
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500">
          <StatusBadge status={job.status} />
          {job.appliedDate && (
            <span>
              Applied{" "}
              {new Date(job.appliedDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
            </span>
          )}
          {job.appliedResumeTrack && <span>with the {job.appliedResumeTrack} resume</span>}
          <span>Added {new Date(job.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
        </div>

        {job.aiSummary && (
          <p className="rounded-lg border border-blue-900/40 bg-blue-950/30 px-4 py-3 text-sm leading-6 text-zinc-300">
            <span className="font-medium text-blue-300">Role summary: </span>
            {job.aiSummary}
          </p>
        )}
      </div>

      {descriptionEdited && (
        <p className="rounded-lg border border-amber-900/40 bg-amber-950/30 px-4 py-3 text-sm text-amber-200">
          Description changed. Re-analyze to update the scores.
        </p>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-zinc-100">Resume matches</h2>
          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`flex flex-wrap items-center gap-3 rounded-md border border-zinc-700 px-3 py-1.5 ${
                analyzing ? "opacity-60" : ""
              }`}
            >
              {resumes.map((r) => (
                <label key={r.id} className="flex cursor-pointer items-center gap-1.5 text-sm text-zinc-200">
                  <input
                    type="checkbox"
                    checked={selectedResumeIds.includes(r.id)}
                    disabled={analyzing}
                    onChange={(e) =>
                      setSelectedResumeIds((prev) =>
                        e.target.checked ? [...prev, r.id] : prev.filter((x) => x !== r.id),
                      )
                    }
                    className="size-4 accent-blue-500"
                  />
                  {r.trackName}
                </label>
              ))}
            </div>
            <Button busy={analyzing} onClick={runAnalysis}>
              Re-analyze
            </Button>
          </div>
        </div>
        {analyzing && (
          <p className="rounded-lg border border-blue-900/40 bg-blue-950/30 px-4 py-3 text-sm text-blue-200">
            Analyzing against {selectedResumeIds.length}{" "}
            {selectedResumeIds.length === 1 ? "resume" : "resumes"}… AI runs can take a few minutes, please keep this
            page open.
          </p>
        )}
        {matches.length === 0 ? (
          <EmptyState
            title="No analyses yet"
            message="Run the matcher to score this job against every resume version and get strengths, gaps, and fixes."
          />
        ) : (
          <div className={`grid gap-4 ${matches.length > 1 ? "lg:grid-cols-2" : ""}`}>
            {matches.map((match, i) => (
              <div key={match.resumeId} className="space-y-2">
                <div className="flex items-center justify-between text-xs text-zinc-500">
                  <span>vs previous run</span>
                  <ScoreDelta score={match.score} prevScore={match.prevScore} />
                </div>
                <MatchCard match={match} isBestFit={matches.length > 1 && i === 0} />
              </div>
            ))}
          </div>
        )}
        {best && matches.length > 1 && (
          <p className="text-xs text-zinc-500">
            Best fit: <span className="font-medium text-zinc-300">{best.resumeTrack}</span> at {best.score}.
          </p>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-zinc-100">Score history</h2>
        {history.length === 0 ? (
          <p className="rounded-lg border border-dashed border-zinc-800 bg-zinc-900/50 px-6 py-8 text-center text-sm text-zinc-500">
            Runs will appear here after the first analysis.
          </p>
        ) : (
          <HistoryList runs={history} />
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-zinc-100">Notes</h2>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={4}
          placeholder="Anything to remember about this application…"
          className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-blue-500 focus:outline-none"
        />
        <div className="flex justify-end">
          <Button
            busy={notesSaving}
            onClick={async () => {
              setNotesSaving(true);
              try {
                await patchJob({ notes: notes.trim() || null }, "Notes saved.");
              } catch (err) {
                toast(err instanceof Error ? err.message : "Failed to save notes.", "error");
              } finally {
                setNotesSaving(false);
              }
            }}
          >
            Save notes
          </Button>
        </div>
      </section>

      {editing && data && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 px-4 py-8">
          <div className="mx-auto max-w-2xl rounded-lg border border-zinc-800 bg-zinc-900 p-5">
            <h2 className="mb-4 text-lg font-semibold text-zinc-100">Edit job</h2>
            <JobForm
              mode="edit"
              busy={savingEdit}
              submitLabel="Save changes"
              initial={{
                link: job.link ?? "",
                companyName: job.company.name,
                roleTitle: job.roleTitle,
                location: job.location ?? "",
                description: job.description,
              }}
              onSubmit={saveEdits}
              onCancel={() => setEditing(false)}
            />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title={`Delete "${job.roleTitle}" at ${job.company.name}?`}
        message={
          history.length > 0
            ? `This also deletes its ${history.length} saved match ${
                history.length === 1 ? "analysis" : "analyses"
              }. This can't be undone.`
            : "This can't be undone."
        }
        busy={deleteBusy}
        onConfirm={async () => {
          setDeleteBusy(true);
          setConfirmDelete(false);
          try {
            const res = await fetch(`/api/jobs/${id}`, { method: "DELETE" });
            const body = await res.json();
            if (!res.ok) throw new Error(body.error ?? "Failed to delete job.");
            toast("Job deleted.");
            router.push("/jobs");
          } catch (err) {
            toast(err instanceof Error ? err.message : "Failed to delete job.", "error");
          } finally {
            setDeleteBusy(false);
          }
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
