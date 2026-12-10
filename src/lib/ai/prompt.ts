const MAX_JD_CHARS = 12000;
const MAX_RESUME_CHARS = 6000;

export function buildAnalysisPrompt(
  jdText: string,
  resume: { trackName: string; resumeText: string; keywords: string[] },
): { system: string; user: string } {
  const jd = jdText.slice(0, MAX_JD_CHARS);
  const resumeText = resume.resumeText.slice(0, MAX_RESUME_CHARS);
  const keywords = resume.keywords.join(", ") || "(none)";
  const system = [
    "You are a resume-vs-job-description analyst for a job application tracker.",
    "You compare one job description against one resume version and return structured JSON.",
    "Rules:",
    "- Build a checklist of 6 to 12 requirements taken from the posting itself (quote or closely paraphrase each requirement).",
    "- importance: MUST_HAVE for required or hard requirements, NICE_TO_HAVE for preferred or bonus items.",
    "- Judge status ONLY against the resume:",
    "  MET = the resume clearly shows the requirement; PARTIAL = related experience but not a clear match; MISSING = no evidence.",
    "- evidence: a short quote or close paraphrase from the resume backing the status; empty string when MISSING.",
    "- strengths: up to 4 short bullets describing what matches strongly.",
    "- gaps: up to 4 short bullets describing what is missing or weak.",
    "- fixes: up to 3 concrete, specific tweaks the candidate could make to this resume for this posting.",
    "- Never output a numeric score; scoring is computed separately from the checklist.",
    "Respond with JSON only.",
  ].join("\n");
  const user = [
    "JOB DESCRIPTION:",
    jd,
    "",
    `RESUME TRACK NAME: ${resume.trackName}`,
    "RESUME:",
    resumeText,
    "",
    `CANDIDATE KEYWORDS: ${keywords}`,
  ].join("\n");
  return { system, user };
}
