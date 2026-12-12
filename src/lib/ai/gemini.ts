import { buildAnalysisPrompt } from "./prompt";
import { aiAnalysisSchema, type AiAnalysis } from "./schema";

const API_ROOT = "https://generativelanguage.googleapis.com/v1beta/models";
export const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";
const TIMEOUT_MS = 90_000;

export function isAiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

export function currentModelName(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

const responseSchema = {
  type: "OBJECT",
  properties: {
    aiSummary: { type: "STRING" },
    checklist: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          requirement: { type: "STRING" },
          importance: { type: "STRING", enum: ["MUST_HAVE", "NICE_TO_HAVE"] },
          status: { type: "STRING", enum: ["MET", "PARTIAL", "MISSING"] },
          evidence: { type: "STRING" },
        },
        required: ["requirement", "importance", "status", "evidence"],
      },
    },
    strengths: { type: "ARRAY", items: { type: "STRING" } },
    gaps: { type: "ARRAY", items: { type: "STRING" } },
    fixes: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["aiSummary", "checklist", "strengths", "gaps", "fixes"],
};

type GeminiResponse = {
  candidates?: {
    finishReason?: string;
    content?: { parts?: { text?: string }[] };
  }[];
  promptFeedback?: { blockReason?: string };
};

export async function analyzeWithGemini(
  jdText: string,
  resume: { trackName: string; resumeText: string; keywords: string[] },
): Promise<AiAnalysis> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set.");
  const model = currentModelName();
  const { system, user } = buildAnalysisPrompt(jdText, resume);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_ROOT}/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema,
          temperature: 0.2,
        },
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (controller.signal.aborted) throw new Error("Gemini request timed out.");
    throw new Error(`Could not reach Gemini: ${err instanceof Error ? err.message : "unknown error"}`);
  } finally {
    clearTimeout(timer);
  }

  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const msg =
      body && typeof body === "object" && "error" in body && body.error && typeof body.error === "object" && "message" in body.error
        ? String((body.error as { message: unknown }).message)
        : `HTTP ${res.status}`;
    throw new Error(`Gemini API error: ${msg}`);
  }

  const data = body as GeminiResponse;
  if (data.promptFeedback?.blockReason) {
    throw new Error(`Gemini blocked the prompt (${data.promptFeedback.blockReason}).`);
  }
  const candidate = data.candidates?.[0];
  const text = (candidate?.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("")
    .trim();
  if (!text) throw new Error("Gemini returned an empty response.");
  if (candidate?.finishReason && candidate.finishReason !== "STOP") {
    throw new Error(`Gemini stopped early (${candidate.finishReason}).`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Gemini returned invalid JSON.");
  }
  return aiAnalysisSchema.parse(parsed);
}
