"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";

export type AddJobFormValues = {
  link: string;
  companyName: string;
  roleTitle: string;
  location: string;
  description: string;
  notes: string;
};

const inputClasses =
  "w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-blue-500 focus:outline-none";

type CompanySuggestion = { id: number; name: string };

export function AddJobForm({
  busy,
  onSubmit,
  onCancel,
}: {
  busy: boolean;
  onSubmit: (values: AddJobFormValues) => void;
  onCancel: () => void;
}) {
  const [link, setLink] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [companies, setCompanies] = useState<CompanySuggestion[]>([]);
  const [reading, setReading] = useState(false);
  const [readNote, setReadNote] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setLink("");
      setCompanyName("");
      setRoleTitle("");
      setLocation("");
      setDescription("");
      setNotes("");
      setReading(false);
      setReadNote(null);
    });
    return () => {
      cancelled = true;
    };
  }, []);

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
      setReadNote("Read the page — check the description before adding.");
    } catch {
      setReadNote("Couldn't read this page — paste the description below.");
    } finally {
      setReading(false);
    }
  }

  const valid = companyName.trim() && roleTitle.trim() && description.trim();

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid || busy) return;
        onSubmit({ link, companyName, roleTitle, location, description, notes });
      }}
    >
      <div>
        <label htmlFor="link" className="mb-1 block text-xs font-medium text-zinc-400">
          Job link (optional)
        </label>
        <div className="flex gap-2">
          <input
            id="link"
            value={link}
            onChange={(e) => {
              setLink(e.target.value);
              if (readNote) setReadNote(null);
            }}
            placeholder="https://company.com/careers/role"
            className={inputClasses}
          />
          <Button type="button" variant="secondary" busy={reading} onClick={readFromLink} disabled={!link.trim()}>
            Read from link
          </Button>
        </div>
        {readNote && (
          <p className={`mt-1 text-xs ${readNote.startsWith("Read the page") ? "text-green-400" : "text-amber-400"}`}>
            {readNote}
          </p>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="companyName" className="mb-1 block text-xs font-medium text-zinc-400">
            Company (pick an existing one or type a new name)
          </label>
          <input
            id="companyName"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            list="company-suggestions"
            placeholder="Google"
            className={inputClasses}
          />
          <datalist id="company-suggestions">
            {companies.map((c) => (
              <option key={c.id} value={c.name} />
            ))}
          </datalist>
        </div>
        <div>
          <label htmlFor="roleTitle" className="mb-1 block text-xs font-medium text-zinc-400">
            Role title
          </label>
          <input
            id="roleTitle"
            value={roleTitle}
            onChange={(e) => setRoleTitle(e.target.value)}
            placeholder="Data Analyst, Growth"
            className={inputClasses}
          />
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
          placeholder="San Francisco, CA (hybrid)"
          className={inputClasses}
        />
      </div>
      <div>
        <label htmlFor="description" className="mb-1 block text-xs font-medium text-zinc-400">
          Job description
        </label>
        <textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={10}
          placeholder="Paste the full job description here…"
          className={inputClasses}
        />
      </div>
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
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" busy={busy}>
          Add & analyze
        </Button>
      </div>
    </form>
  );
}
