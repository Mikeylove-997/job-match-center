"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AddJobForm, type AddJobFormValues } from "@/components/jobs/AddJobForm";
import { useToast } from "@/components/ui/Toast";

export default function NewJobPage() {
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [pendingResumeCount, setPendingResumeCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setBusy(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(values: AddJobFormValues) {
    setBusy(true);
    setPendingResumeCount(values.resumeIds.length);
    try {
      const body = {
        companyName: values.companyName,
        roleTitle: values.roleTitle,
        link: values.link.trim() || undefined,
        location: values.location.trim() || undefined,
        description: values.description,
        notes: values.notes.trim() || undefined,
      };
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to add job.");
      toast(`Job "${data.job.roleTitle}" added.`);
      try {
        const ares = await fetch(`/api/jobs/${data.job.id}/analyze`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values.resumeIds.length > 0 ? { resumeIds: values.resumeIds } : {}),
        });
        const adata = await ares.json();
        if (ares.ok && adata.note) toast(adata.note);
        else if (!ares.ok) toast(adata.error ?? "Analysis failed. Run it from the job page.", "error");
      } catch {
        toast("Job saved, but analysis failed to start. Run it from the job page.", "error");
      }
      router.push(`/jobs/${data.job.id}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to add job.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Add job</h1>
      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
        <AddJobForm
          busy={busy}
          onSubmit={handleSubmit}
          onCancel={() => router.push("/jobs")}
        />
      </div>
      {busy && (
        <p className="rounded-lg border border-blue-900/40 bg-blue-950/30 px-4 py-3 text-sm text-blue-200">
          {pendingResumeCount
            ? `Saving the job and analyzing against ${pendingResumeCount} ${
                pendingResumeCount === 1 ? "resume" : "resumes"
              }…`
            : "Saving the job…"}{" "}
          AI runs can take up to a minute, please keep this page open.
        </p>
      )}
    </div>
  );
}
