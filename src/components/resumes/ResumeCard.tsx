"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";

export type ResumeSummary = {
  id: number;
  trackName: string;
  resumeText: string;
  keywords: string[];
  createdAt: string;
  updatedAt: string;
  avgScore: number | null;
  analysisCount: number;
  timesBestFit: number;
};

type Props = {
  resume: ResumeSummary;
  onEdit: () => void;
  onDelete: () => void;
};

function scoreTone(score: number | null): string {
  if (score == null) return "border-zinc-700 bg-zinc-800 text-zinc-400";
  if (score >= 75) return "border-green-900 bg-green-950 text-green-300";
  if (score >= 50) return "border-amber-900 bg-amber-950 text-amber-300";
  return "border-red-900 bg-red-950 text-red-300";
}

export function ResumeCard({ resume, onEdit, onDelete }: Props) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">{resume.trackName}</h2>
          <p className="mt-1 text-xs text-zinc-500">
            Updated{" "}
            {new Date(resume.updatedAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-md border px-2.5 py-1 text-xs font-medium ${scoreTone(resume.avgScore)}`}
            title="Average match score across analyzed jobs (latest run per job)"
          >
            {resume.avgScore == null ? "No analyses yet" : `Avg score ${resume.avgScore}`}
          </span>
          <span className="rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-xs text-zinc-300">
            Best fit for {resume.timesBestFit} {resume.timesBestFit === 1 ? "job" : "jobs"}
          </span>
        </div>
      </div>

      {resume.keywords.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {resume.keywords.map((kw) => (
            <span
              key={kw}
              className="rounded border border-blue-900/40 bg-blue-950/40 px-2 py-0.5 text-[11px] text-blue-300"
            >
              {kw}
            </span>
          ))}
        </div>
      )}

      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="text-xs text-zinc-500">
          {resume.analysisCount} {resume.analysisCount === 1 ? "analysis" : "analyses"}
        </span>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setExpanded((v) => !v)}>
            {expanded ? "Hide text" : "View text"}
          </Button>
          <Button variant="secondary" onClick={onEdit}>
            Edit
          </Button>
          <Button variant="danger" onClick={onDelete}>
            Delete
          </Button>
        </div>
      </div>

      {expanded && (
        <pre className="mt-4 max-h-96 overflow-auto whitespace-pre-wrap rounded-md border border-zinc-800 bg-zinc-950 p-4 font-mono text-xs leading-5 text-zinc-300">
          {resume.resumeText}
        </pre>
      )}
    </div>
  );
}
