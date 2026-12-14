"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";

export type JobFormValues = {
  link: string;
  companyName: string;
  roleTitle: string;
  location: string;
  description: string;
  notes: string;
  resumeIds: number[];
};

const inputClasses =
  "w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-blue-500 focus:outline-none";
const inputErrorClasses =
  "w-full rounded-md border border-red-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-red-500 focus:outline-none";

type FieldErrors = { companyName?: string; roleTitle?: string; description?: string; resumeIds?: string };

type CompanySuggestion = { id: number; name: string };

const REQUIRED_ORDER = ["companyName", "roleTitle", "description"] as const;

type ResumeOption = { id: number; trackName: string };

export function JobForm({
  busy,
  onSubmit,
  onCancel,
  mode = "create",
  initial,
  submitLabel,
}: {
  busy: boolean;
  onSubmit: (values: JobFormValues) => void;
  onCancel: () => void;
  mode?: "create" | "edit";
  initial?: Partial<Omit<JobFormValues, "resumeIds">>;
  submitLabel?: string;
}) {
  const initialKey = JSON.stringify(initial ?? {});
  const blank = useMemo(
    () => ({
      link: initial?.link ?? "",
      companyName: initial?.companyName ?? "",
      roleTitle: initial?.roleTitle ?? "",
      location: initial?.location ?? "",
      description: initial?.description ?? "",
      notes: initial?.notes ?? "",
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [initialKey],
  );
  const [link, setLink] = useState(blank.link);
  const [companyName, setCompanyName] = useState(blank.companyName);
  const [roleTitle, setRoleTitle] = useState(blank.roleTitle);
  const [location, setLocation] = useState(blank.location);
  const [description, setDescription] = useState(blank.description);
  const [notes, setNotes] = useState(blank.notes);
  const [companies, setCompanies] = useState<CompanySuggestion[]>([]);
  const [resumes, setResumes] = useState<ResumeOption[]>([]);
  const [selectedResumeIds, setSelectedResumeIds] = useState<number[]>([]);
  const [reading, setReading] = useState(false);
  const [readNote, setReadNote] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setLink(blank.link);
      setCompanyName(blank.companyName);
      setRoleTitle(blank.roleTitle);
      setLocation(blank.location);
      setDescription(blank.description);
      setNotes(blank.notes);
      setReading(false);
      setReadNote(null);
      setErrors({});
    });
    return () => {
      cancelled = true;
    };
  }, [blank]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/companies")
      .then(async (res) => {
        const data = await res.json();
        if (res.ok && !cancelled) setCompanies(data.companies);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/resumes")
      .then(async (res) => {
        const data = await res.json();
        if (res.ok && !cancelled) {
          const options: ResumeOption[] = data.resumes.map((r: { id: number; trackName: string }) => ({
            id: r.id,
            trackName: r.trackName,
          }));
          setResumes(options);
          setSelectedResumeIds(options.map((r) => r.id));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  function clearError(field: keyof FieldErrors) {
    setErrors((prev) => {
      if (!(field in prev)) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  async function readFromLink() {
    if (!link.trim() || reading) return;
    setReading(true);
    setReadNote(null);
    try {
      const res = await fetch("/api/jobs/read-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ link }),
      });
      const body = await res.json();
      if (!res.ok) {
        setReadNote(body.error ?? "Couldn't read this page — paste the description below.");
        return;
      }
      if (!body.ok) {
        setReadNote(body.message ?? "Couldn't read this page — paste the description below.");
        return;
      }
      if (body.description) setDescription(body.description);
      if (body.roleTitle && !roleTitle.trim()) setRoleTitle(body.roleTitle);
      if (body.company && !companyName.trim()) setCompanyName(body.company);
      if (body.location && !location.trim()) setLocation(body.location);
      setErrors({});
      setReadNote("Read the page — check the fields before adding.");
    } catch {
      setReadNote("Couldn't read this page — paste the description below.");
    } finally {
      setReading(false);
    }
  }

  function toggleResume(id: number, checked: boolean) {
    setSelectedResumeIds((prev) => (checked ? [...prev, id] : prev.filter((x) => x !== id)));
    clearError("resumeIds");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const nextErrors: FieldErrors = {};
    if (!companyName.trim()) nextErrors.companyName = "Company name is required.";
    if (!roleTitle.trim()) nextErrors.roleTitle = "Role title is required.";
    if (!description.trim()) nextErrors.description = "Job description is required.";
    if (mode === "create" && resumes.length > 0 && selectedResumeIds.length === 0) {
      nextErrors.resumeIds = "Pick at least one resume.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const first = REQUIRED_ORDER.find((field) => nextErrors[field]);
      if (first) {
        document.getElementById(first)?.focus();
      } else if (nextErrors.resumeIds) {
        document.getElementById("resume-checkboxes")?.scrollIntoView({ block: "center" });
        document.querySelector<HTMLInputElement>('input[name="resume-option"]')?.focus();
      }
      return;
    }
    onSubmit({ link, companyName, roleTitle, location, description, notes, resumeIds: selectedResumeIds });
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div>
        <label htmlFor="link" className="mb-1 block text-xs font-medium text-zinc-400">
          Job link (optional)
        </label>
        {mode === "create" ? (
          <div className="flex gap-2">
            <input
              id="link"
              value={link}
              onChange={(e) => {
                setLink(e.target.value);
                if (readNote) setReadNote(null);
              }}
              placeholder="e.g. https://company.com/careers/role"
              className={inputClasses}
            />
            <Button type="button" variant="secondary" busy={reading} onClick={readFromLink} disabled={!link.trim()}>
              Read from link
            </Button>
          </div>
        ) : (
          <input
            id="link"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="e.g. https://company.com/careers/role"
            className={inputClasses}
          />
        )}
        {readNote && (
          <p className={`mt-1 text-xs ${readNote.startsWith("Read the page") ? "text-green-400" : "text-amber-400"}`}>
            {readNote}
          </p>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="companyName" className="mb-1 block text-xs font-medium text-zinc-400">
            Company (pick an existing one or type a new name) <span className="text-red-400">*</span>
          </label>
          <input
            id="companyName"
            value={companyName}
            onChange={(e) => {
              setCompanyName(e.target.value);
              clearError("companyName");
            }}
            list="company-suggestions"
            placeholder="e.g. Google"
            className={errors.companyName ? inputErrorClasses : inputClasses}
            aria-invalid={Boolean(errors.companyName)}
            aria-describedby={errors.companyName ? "companyName-error" : undefined}
          />
          {errors.companyName && (
            <p id="companyName-error" className="mt-1 text-xs text-red-400">
              {errors.companyName}
            </p>
          )}
          <datalist id="company-suggestions">
            {companies.map((c) => (
              <option key={c.id} value={c.name} />
            ))}
          </datalist>
        </div>
        <div>
          <label htmlFor="roleTitle" className="mb-1 block text-xs font-medium text-zinc-400">
            Role title <span className="text-red-400">*</span>
          </label>
          <input
            id="roleTitle"
            value={roleTitle}
            onChange={(e) => {
              setRoleTitle(e.target.value);
              clearError("roleTitle");
            }}
            placeholder="e.g. Data Analyst, Growth"
            className={errors.roleTitle ? inputErrorClasses : inputClasses}
            aria-invalid={Boolean(errors.roleTitle)}
            aria-describedby={errors.roleTitle ? "roleTitle-error" : undefined}
          />
          {errors.roleTitle && (
            <p id="roleTitle-error" className="mt-1 text-xs text-red-400">
              {errors.roleTitle}
            </p>
          )}
        </div>
      </div>
      <div>
        <label htmlFor="location" className="mb-1 block text-xs font-medium text-zinc-400">
          Location (optional)
        </label>
        <input
          id="location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="e.g. San Francisco, CA (hybrid)"
          className={inputClasses}
        />
      </div>
      <div>
        <label htmlFor="description" className="mb-1 block text-xs font-medium text-zinc-400">
          Job description <span className="text-red-400">*</span>
        </label>
        <textarea
          id="description"
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            clearError("description");
          }}
          rows={10}
          placeholder="Paste the full job description here…"
          className={errors.description ? inputErrorClasses : inputClasses}
          aria-invalid={Boolean(errors.description)}
          aria-describedby={errors.description ? "description-error" : undefined}
        />
        {errors.description && (
          <p id="description-error" className="mt-1 text-xs text-red-400">
            {errors.description}
          </p>
        )}
      </div>
      {mode === "create" && resumes.length > 0 && (
        <div>
          <span className="mb-1 block text-xs font-medium text-zinc-400">
            Resumes to analyze <span className="text-red-400">*</span>
          </span>
          <div
            id="resume-checkboxes"
            className={`flex flex-wrap gap-3 rounded-md border px-3 py-2.5 ${
              errors.resumeIds ? "border-red-700" : "border-zinc-700"
            }`}
            aria-describedby={errors.resumeIds ? "resumeIds-error" : undefined}
          >
            {resumes.map((r) => (
              <label key={r.id} className="flex cursor-pointer items-center gap-1.5 text-sm text-zinc-200">
                <input
                  type="checkbox"
                  name="resume-option"
                  checked={selectedResumeIds.includes(r.id)}
                  disabled={busy}
                  onChange={(e) => toggleResume(r.id, e.target.checked)}
                  className="size-4 accent-blue-500"
                />
                {r.trackName}
              </label>
            ))}
          </div>
          {errors.resumeIds && (
            <p id="resumeIds-error" className="mt-1 text-xs text-red-400">
              {errors.resumeIds}
            </p>
          )}
        </div>
      )}
      {mode === "create" && (
        <div>
          <label htmlFor="notes" className="mb-1 block text-xs font-medium text-zinc-400">
            Notes (optional)
          </label>
          <textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Anything to remember about this posting…"
            className={inputClasses}
          />
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" busy={busy}>
          {submitLabel ?? "Add & analyze"}
        </Button>
      </div>
    </form>
  );
}
