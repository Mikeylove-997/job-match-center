import { buildAnalysisPrompt } from "./prompt";
import { aiAnalysisSchema, type AiAnalysis } from "./schema";

const API_ROOT = "https://generativelanguage.googleapis.com/v1beta/models";
export const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";
const TIMEOUT_MS = 90_000;
const RETRY_DELAYS_MS = [2_000, 5_000, 10_000];

export class GeminiError extends Error {
  readonly retryable: boolean;
  readonly reason: string;

  constructor(message: string, options: { retryable: boolean; reason: string }) {
    super(message);
    this.name = "GeminiError";
    this.retryable = options.retryable;
    this.reason = options.reason;
  }
}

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

async function attemptGemini(
  key: string,
  model: string,
  body: string,
): Promise<AiAnalysis> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_ROOT}/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body,
      signal: controller.signal,
    });
  } catch (err) {
    if (controller.signal.aborted) {
      throw new GeminiError("Gemini request timed out.", {
        retryable: true,
        reason: "Gemini did not respond in time",
      });
    }
    throw new GeminiError(`Could not reach Gemini: ${err instanceof Error ? err.message : "unknown error"}`, {
      retryable: true,
      reason: "Gemini could not be reached",
    });
  } finally {
    clearTimeout(timer);
  }

  const raw = await res.text().catch(() => "");
  let bodyJson: unknown = null;
  try {
    bodyJson = raw ? JSON.parse(raw) : null;
  } catch {
    bodyJson = null;
  }

  if (!res.ok) {
    const detail =
      bodyJson && typeof bodyJson === "object" && "error" in bodyJson && bodyJson.error && typeof bodyJson.error === "object" && "message" in bodyJson.error
        ? String((bodyJson.error as { message: unknown }).message)
        : `HTTP ${res.status}`;
    if (res.status === 429) {
      throw new GeminiError(`Gemini rate limit hit: ${detail}`, {
        retryable: true,
        reason: "Gemini was rate-limited",
      });
    }
    if (res.status >= 500) {
      throw new GeminiError(`Gemini server error: ${detail}`, {
        retryable: true,
        reason: "Gemini had a server error",
      });
    }
    throw new GeminiError(`Gemini API error: ${detail}`, {
      retryable: false,
      reason: "Gemini rejected the request",
    });
  }

  const data = bodyJson as GeminiResponse | null;
  if (!data) {
    throw new GeminiError("Gemini returned an unreadable response.", {
      retryable: true,
      reason: "Gemini returned an unreadable response",
    });
  }
  if (data.promptFeedback?.blockReason) {
    throw new GeminiError(`Gemini blocked the prompt (${data.promptFeedback.blockReason}).`, {
      retryable: false,
      reason: "Gemini blocked the prompt",
    });
  }
  const candidate = data.candidates?.[0];
  const text = (candidate?.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("")
    .trim();
  if (!text) {
    throw new GeminiError("Gemini returned an empty response.", {
      retryable: true,
      reason: "Gemini returned an empty response",
    });
  }
  if (candidate?.finishReason && candidate.finishReason !== "STOP") {
    throw new GeminiError(`Gemini stopped early (${candidate.finishReason}).`, {
      retryable: true,
      reason: "Gemini's response was cut off",
    });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new GeminiError("Gemini returned invalid JSON.", {
      retryable: true,
      reason: "Gemini returned invalid JSON",
    });
  }
  try {
    return aiAnalysisSchema.parse(parsed);
  } catch {
    throw new GeminiError("Gemini returned an unexpected response structure.", {
      retryable: true,
      reason: "Gemini returned an unexpected response structure",
    });
  }
}

export async function analyzeWithGemini(
  jdText: string,
  resume: { trackName: string; resumeText: string; keywords: string[] },
): Promise<AiAnalysis> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new GeminiError("GEMINI_API_KEY is not set.", {
      retryable: false,
      reason: "the Gemini API key is not set",
    });
  }
  const model = currentModelName();
  const { system, user } = buildAnalysisPrompt(jdText, resume);
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: user }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema,
      temperature: 0.2,
    },
  });

  let lastError: GeminiError | null = null;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt - 1]));
    try {
      return await attemptGemini(key, model, body);
    } catch (err) {
      lastError =
        err instanceof GeminiError
          ? err
          : new GeminiError(err instanceof Error ? err.message : "Unknown Gemini error.", {
              retryable: false,
              reason: "an unexpected error occurred",
            });
      if (!lastError.retryable) throw lastError;
    }
  }
  throw lastError;
}
