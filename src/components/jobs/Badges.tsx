import { jobStatusLabel, jobStatusTone } from "@/lib/status";

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`rounded-md border px-2.5 py-1 text-xs font-medium ${jobStatusTone(status)}`}>
      {jobStatusLabel(status)}
    </span>
  );
}

export function VerdictBadge({ verdict }: { verdict: string }) {
  const tone =
    verdict === "APPLY"
      ? "border-green-900 bg-green-950/60 text-green-300"
      : verdict === "CONSIDER"
        ? "border-amber-900 bg-amber-950/60 text-amber-300"
        : "border-red-900 bg-red-950/60 text-red-300";
  const label = verdict === "APPLY" ? "Apply" : verdict === "CONSIDER" ? "Consider" : "Skip";
  return <span className={`rounded-md border px-2.5 py-1 text-xs font-medium ${tone}`}>{label}</span>;
}

export function ScoreDelta({ score, prevScore }: { score: number; prevScore: number | null }) {
  if (prevScore == null) {
    return <span className="text-xs text-zinc-500">new</span>;
  }
  const delta = score - prevScore;
  if (delta === 0) {
    return <span className="text-xs text-zinc-500">– unchanged</span>;
  }
  return delta > 0 ? (
    <span className="text-xs text-green-400">▲ +{delta}</span>
  ) : (
    <span className="text-xs text-red-400">▼ {delta}</span>
  );
}

export function SourceBadge({ source, model }: { source: string; model?: string | null }) {
  if (source === "KEYWORD") {
    return (
      <span
        className="rounded border border-amber-900/50 bg-amber-950/40 px-2 py-0.5 text-[11px] text-amber-300"
        title="AI was unavailable for this run — scored by keyword matching"
      >
        keyword fallback
      </span>
    );
  }
  const known = Boolean(model) && model !== "keyword" && model !== "unknown";
  return (
    <span
      className="rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300"
      title={known ? `Produced by ${model}` : "Produced by AI (model not recorded)"}
    >
      {known ? `AI · ${model}` : "AI · unknown model"}
    </span>
  );
}
