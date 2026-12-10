import type { ChecklistItem } from "./scoring";

const STOP = new Set([
  "the", "and", "for", "with", "you", "your", "our", "their", "have", "has",
  "are", "will", "years", "year", "experience", "strong", "plus", "role",
  "work", "working", "team", "teams", "ability", "skills", "this", "that",
  "about", "into", "from", "who", "what", "how", "new", "other", "all",
]);

export function requirementTokens(text: string): string[] {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9+#\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
}

export function tokenSet(text: string): Set<string> {
  return new Set(
    (text || "")
      .toLowerCase()
      .replace(/[^a-z0-9+#\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2),
  );
}

export function resumeTokenBag(resume: {
  trackName: string;
  resumeText: string;
  keywords: string[];
}): Set<string> {
  return new Set([
    ...requirementTokens(resume.trackName),
    ...requirementTokens(resume.resumeText),
    ...resume.keywords.flatMap((k) => requirementTokens(k)),
  ]);
}

export function computePrescreenScore(
  resumes: { trackName: string; resumeText: string; keywords: string[] }[],
  jdText: string,
): number {
  if (!resumes?.length || !jdText) return 0;
  const resumeText = resumes.map((r) => [r.trackName, r.resumeText, r.keywords.join(" ")].join(" ")).join(" ");
  const resumeTokens = tokenSet(resumeText);
  const jdTokens = tokenSet(jdText);
  if (!jdTokens.size || !resumeTokens.size) return 0;
  let matched = 0;
  jdTokens.forEach((t) => {
    if (resumeTokens.has(t)) matched++;
  });
  return Math.min(100, Math.round((matched / jdTokens.size) * 100));
}

export const DEFAULT_MET_AT = 0.55;
export const DEFAULT_PARTIAL_AT = 0.3;

export function matchRequirementStatus(
  requirement: string,
  bag: Set<string>,
  metAt: number = DEFAULT_MET_AT,
  partialAt: number = DEFAULT_PARTIAL_AT,
): { status: ChecklistItem["status"]; evidence: string } {
  const tokens = requirementTokens(requirement);
  const hits = tokens.filter((t) => bag.has(t));
  const ratio = tokens.length === 0 ? 0 : hits.length / tokens.length;
  const status: ChecklistItem["status"] =
    ratio >= metAt ? "MET" : ratio >= partialAt ? "PARTIAL" : "MISSING";
  return { status, evidence: hits.slice(0, 4).join(", ") };
}

export type RequirementDraft = {
  text: string;
  importance: ChecklistItem["importance"];
};

export function buildKeywordChecklist(
  requirements: RequirementDraft[],
  bag: Set<string>,
  metAt: number = DEFAULT_MET_AT,
  partialAt: number = DEFAULT_PARTIAL_AT,
): ChecklistItem[] {
  return requirements.map((r) => {
    const { status, evidence } = matchRequirementStatus(r.text, bag, metAt, partialAt);
    return {
      requirement: r.text,
      importance: r.importance,
      status,
      evidence,
    } satisfies ChecklistItem;
  });
}

export function buildNarratives(checklist: ChecklistItem[]) {
  const strengths = checklist
    .filter((i) => i.status === "MET")
    .slice(0, 4)
    .map((i) => `${i.requirement} — matched on: ${i.evidence}`);
  const gaps = checklist
    .filter((i) => i.status !== "MET")
    .slice(0, 4)
    .map((i) => `${i.status === "PARTIAL" ? "Partially shown" : "No evidence"}: ${i.requirement}`);
  const fixes = checklist
    .filter((i) => i.status !== "MET")
    .slice(0, 3)
    .map((i) =>
      i.status === "PARTIAL"
        ? `Strengthen "${i.requirement}" with a concrete example or metric.`
        : `If you have any exposure to "${i.requirement}", add it explicitly; otherwise be ready to address it head-on.`,
    );
    return { strengths, gaps, fixes };
}

const MUST_SECTION =
  /(requirements?|what we('| a)?re looking for|minimum qualifications|must[- ]haves?|what you('| w)ill (do|need)|who you are)/i;
const NICE_SECTION = /(preferred qualifications?|nice[- ]to[- ]have|bonus|plus(es)?|good to have)/i;
const NICE_WORDS = /(preferred|nice[- ]to[- ]have|bonus|a plus|\bplus\b)/i;
const PARAGRAPH_HINT =
  /\b(years|experience|proficien\w*|knowledge|familiar\w*|skilled|expert\w*|strong|degree|analys\w*)\b/i;

function isSectionHeader(line: string, pattern: RegExp): boolean {
  return pattern.test(line) && (line.endsWith(":") || line.split(/\s+/).length <= 4);
}

function cleanLine(raw: string): string {
  return raw
    .trim()
    .replace(/^[-•*·]\s*/, "")
    .replace(/^\d+[.)]\s*/, "")
    .trim();
}

function paragraphScan(jdText: string): RequirementDraft[] {
  const found: RequirementDraft[] = [];
  const sentences = jdText.replace(/\n/g, " ").split(/(?<=[.!?])\s+/);
  for (const s of sentences) {
    const t = s.trim();
    if (t.length < 12 || t.length > 300) continue;
    if (PARAGRAPH_HINT.test(t)) {
      found.push({ text: t, importance: "MUST_HAVE" });
      if (found.length >= 8) break;
    }
  }
  return found;
}

export function extractRequirements(jdText: string): RequirementDraft[] {
  const lines = jdText.split(/\r?\n/);
  if (lines.length < 3) {
    return paragraphScan(jdText);
  }
  const cleaned = lines.map(cleanLine);
  const hasHeader = cleaned.some(
    (line) => line !== "" && (isSectionHeader(line, MUST_SECTION) || isSectionHeader(line, NICE_SECTION)),
  );
  let mode: ChecklistItem["importance"] | null = null;
  let started = !hasHeader;
  const found: RequirementDraft[] = [];

  for (const line of cleaned) {
    if (!line) continue;
    if (isSectionHeader(line, MUST_SECTION)) {
      mode = "MUST_HAVE";
      started = true;
      continue;
    }
    if (isSectionHeader(line, NICE_SECTION)) {
      mode = "NICE_TO_HAVE";
      started = true;
      continue;
    }
    if (!started) continue;
    if (/equal opportunity|how to apply/i.test(line)) continue;
    if (line.length < 12 || line.length > 300) continue;
    found.push({
      text: line,
      importance: mode ?? (NICE_WORDS.test(line) ? "NICE_TO_HAVE" : "MUST_HAVE"),
    });
    if (found.length >= 15) break;
  }

  return found.length > 0 ? found : paragraphScan(jdText);
}

export function keywordFallback(
  jdText: string,
  resume: { trackName: string; resumeText: string; keywords: string[] },
): {
  checklist: ChecklistItem[];
  strengths: string[];
  gaps: string[];
  fixes: string[];
} {
  const bag = resumeTokenBag(resume);
  const requirements = extractRequirements(jdText);
  const checklist = buildKeywordChecklist(requirements, bag);
  const { strengths, gaps, fixes } = buildNarratives(checklist);
  return { checklist, strengths, gaps, fixes };
}
