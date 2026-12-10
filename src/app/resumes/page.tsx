"use client";

import { useCallback, useEffect, useState } from "react";
import { ResumeCard, type ResumeSummary } from "@/components/resumes/ResumeCard";
import { ResumeForm } from "@/components/resumes/ResumeForm";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";

type Editing = { id: number; values: { trackName: string; resumeText: string; keywords: string } } | null;

async function fetchResumes(): Promise<ResumeSummary[]> {
  const res = await fetch("/api/resumes");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to load resumes.");
  return data.resumes;
}

export default function ResumesPage() {
  const toast = useToast();
  const [resumes, setResumes] = useState<ResumeSummary[] | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<Editing>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<ResumeSummary | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setResumes(await fetchResumes());
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to load resumes.", "error");
      setResumes([]);
    }
  }, [toast]);

  useEffect(() => {
    let cancelled = false;
    fetchResumes()
      .then((data) => {
        if (!cancelled) setResumes(data);
      })
      .catch((err) => {
        if (cancelled) return;
        toast(err instanceof Error ? err.message : "Failed to load resumes.", "error");
        setResumes([]);
      });
    return () => {
      cancelled = true;
    };
  }, [toast]);

  async function handleSubmit(values: { trackName: string; resumeText: string; keywords: string[] }) {
    setBusy(true);
    try {
      const url = editing ? `/api/resumes/${editing.id}` : "/api/resumes";
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      toast(editing ? `Resume "${values.trackName}" updated.` : `Resume "${values.trackName}" saved.`);
      setShowAdd(false);
      setEditing(null);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Something went wrong.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      const res = await fetch(`/api/resumes/${deleting.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to delete resume.");
      toast(`Resume "${deleting.trackName}" deleted.`);
      setDeleting(null);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to delete resume.", "error");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Resumes</h1>
        <Button
          onClick={() => {
            setEditing(null);
            setShowAdd(true);
          }}
        >
          Add resume
        </Button>
      </div>

      {showAdd && (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
          <h2 className="mb-4 text-base font-semibold text-zinc-100">New resume version</h2>
          <ResumeForm
            submitLabel="Save resume"
            busy={busy}
            onSubmit={handleSubmit}
            onCancel={() => setShowAdd(false)}
          />
        </div>
      )}

      {editing && (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
          <h2 className="mb-4 text-base font-semibold text-zinc-100">Edit &ldquo;{editing.values.trackName}&rdquo;</h2>
          <ResumeForm
            initial={editing.values}
            submitLabel="Save changes"
            busy={busy}
            onSubmit={handleSubmit}
            onCancel={() => setEditing(null)}
          />
        </div>
      )}

      {resumes === null ? (
        <p className="py-12 text-center text-sm text-zinc-500">Loading resumes…</p>
      ) : resumes.length === 0 && !showAdd ? (
        <EmptyState
          title="No resume versions yet"
          message="Paste up to 10 resume versions. The AI matcher will rank them against any job description and tell you whether it's worth applying."
          action={
            <Button
              onClick={() => {
                setEditing(null);
                setShowAdd(true);
              }}
            >
              Add your first resume
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {resumes.map((resume) => (
            <ResumeCard
              key={resume.id}
              resume={resume}
              onEdit={() =>
                setEditing({
                  id: resume.id,
                  values: {
                    trackName: resume.trackName,
                    resumeText: resume.resumeText,
                    keywords: resume.keywords.join(", "),
                  },
                })
              }
              onDelete={() => setDeleting(resume)}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete "${deleting?.trackName ?? ""}"?`}
        message={
          deleting && deleting.analysisCount > 0
            ? `This also deletes its ${deleting.analysisCount} saved match ${
                deleting.analysisCount === 1 ? "analysis" : "analyses"
              }. This can't be undone.`
            : "This can't be undone."
        }
        busy={deleteBusy}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
