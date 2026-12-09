export type ChecklistItem = {
  requirement: string;
  importance: "MUST_HAVE" | "NICE_TO_HAVE";
  status: "MET" | "PARTIAL" | "MISSING";
  evidence: string;
};

export type Verdict = "APPLY" | "CONSIDER" | "SKIP";

export type ScoredResult = {
  score: number;
  verdict: Verdict;
};

export function computeResult(checklist: ChecklistItem[]): ScoredResult {
  let earned = 0;
  let total = 0;
  for (const item of checklist) {
    const weight = item.importance === "MUST_HAVE" ? 2 : 1;
    const credit = item.status === "MET" ? 1 : item.status === "PARTIAL" ? 0.5 : 0;
    earned += credit * weight;
    total += weight;
  }
  if (total === 0) return { score: 0, verdict: "SKIP" };
  const score = Math.round((100 * earned) / total);
  const verdict = score >= 75 ? "APPLY" : score >= 50 ? "CONSIDER" : "SKIP";
  return { score, verdict };
}
