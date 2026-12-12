import type { ChecklistItem } from "../scoring";
import { keywordFallback } from "../keyword";
import { analyzeWithGemini, currentModelName, isAiConfigured } from "./gemini";

export type AnalysisOutcome = {
  aiSummary: string | null;
  checklist: ChecklistItem[];
  strengths: string[];
  gaps: string[];
  fixes: string[];
  source: "AI" | "KEYWORD";
  model: string;
  note: string | null;
};

export async function analyzeJobPosting(
  jdText: string,
  resume: { trackName: string; resumeText: string; keywords: string[] },
): Promise<AnalysisOutcome> {
  if (isAiConfigured()) {
    try {
      const ai = await analyzeWithGemini(jdText, resume);
      return { ...ai, source: "AI", model: currentModelName(), note: null };
    } catch (err) {
      console.error(
        "[ai] Gemini analysis failed, using keyword fallback:",
        err instanceof Error ? err.message : err,
      );
      const fallback = keywordFallback(jdText, resume);
      return {
        aiSummary: null,
        ...fallback,
        source: "KEYWORD",
        model: "keyword",
        note: "AI analysis failed, so this run used keyword matching instead.",
      };
    }
  }
  const fallback = keywordFallback(jdText, resume);
  return {
    aiSummary: null,
    ...fallback,
    source: "KEYWORD",
    model: "keyword",
    note: "GEMINI_API_KEY is not set, so this run used keyword matching instead.",
  };
}
