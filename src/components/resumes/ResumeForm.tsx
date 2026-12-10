"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";

export type ResumeFormValues = {
  trackName: string;
  resumeText: string;
  keywords: string;
};

type Props = {
  initial?: ResumeFormValues;
  submitLabel: string;
  busy?: boolean;
  onSubmit: (values: { trackName: string; resumeText: string; keywords: string[] }) => void;
  onCancel: () => void;
};

const inputClasses =
  "w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-blue-500 focus:outline-none";

export function ResumeForm({ initial, submitLabel, busy, onSubmit, onCancel }: Props) {
  const [trackName, setTrackName] = useState(initial?.trackName ?? "");
  const [resumeText, setResumeText] = useState(initial?.resumeText ?? "");
  const [keywords, setKeywords] = useState(initial?.keywords ?? "");

  const valid = trackName.trim().length > 0 && resumeText.trim().length > 0;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid || busy) return;
        onSubmit({
          trackName: trackName.trim(),
          resumeText: resumeText.trim(),
          keywords: keywords
            .split(",")
            .map((k) => k.trim())
            .filter(Boolean),
        });
      }}
    >
      <p className="text-sm leading-6 text-zinc-400">
        Give it a label (e.g., &ldquo;Data Analyst&rdquo;, &ldquo;PM&rdquo;), paste the full text, and optionally add
        keywords for better matching.
      </p>
      <div>
        <label htmlFor="trackName" className="mb-1 block text-xs font-medium text-zinc-400">
          Track name
        </label>
        <input
          id="trackName"
          value={trackName}
          onChange={(e) => setTrackName(e.target.value)}
          placeholder="Data Analyst"
          className={inputClasses}
          maxLength={80}
        />
      </div>
      <div>
        <label htmlFor="keywords" className="mb-1 block text-xs font-medium text-zinc-400">
          Keywords (optional, comma-separated)
        </label>
        <input
          id="keywords"
          value={keywords}
          onChange={(e) => setKeywords(e.target.value)}
          placeholder="SQL, Python, Tableau"
          className={inputClasses}
        />
      </div>
      <div>
        <label htmlFor="resumeText" className="mb-1 block text-xs font-medium text-zinc-400">
          Resume text
        </label>
        <textarea
          id="resumeText"
          value={resumeText}
          onChange={(e) => setResumeText(e.target.value)}
          rows={12}
          placeholder="Paste your full resume text here…"
          className={inputClasses}
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" busy={busy}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
