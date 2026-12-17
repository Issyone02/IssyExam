// src/lib/ai/provider.ts — REPLACE ENTIRE FILE
// Provider-agnostic LLM layer with a model fallback chain and quota awareness.
// If the chosen model is rate-limited, overloaded, or unavailable, the call
// automatically continues on the next model in the chain instead of failing.
// A process-wide cooldown prevents click bursts from burning the free tier.

export type ChatMessage = { role: "system" | "user"; content: string };

export type GenerationResult = {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
};

export type GenerateOptions = { temperature?: number; maxTokens?: number };

export type AIErrorKind =
  | "not_configured"
  | "auth"
  | "rate_limited"
  | "network"
  | "blocked"
  | "unknown";

export class AIError extends Error {
  kind: AIErrorKind;
  retryAfterSeconds?: number;
  constructor(kind: AIErrorKind, message: string, retryAfterSeconds?: number) {
    super(message);
    this.kind = kind;
    this.name = "AIError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface LLMProvider {
  readonly name: string;
  generate(messages: ChatMessage[], options?: GenerateOptions): Promise<GenerationResult>;
}

type GeminiResponse = {
  candidates?: {
    content?: { parts?: { text?: string }[] };
    finishReason?: string;
  }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  error?: { details?: { retryDelay?: string }[] };
};

function modelChain(): string[] {
  const primary = process.env.AI_MODEL || "gemini-3.8-flash";
  const extra = (process.env.AI_MODEL_FALLBACKS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const defaults = [
    "gemini-flash-latest",
    "gemini-3.5-flash",
    "gemini-3.1-flash-lite",
    "gemini-2.5-flash",
  ];
  return [...new Set([primary, ...extra, ...defaults])];
}

let cooldownUntil = 0;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function retryDelaySeconds(res: Response, body: string): number | null {
  const header = res.headers.get("retry-after");
  if (header) {
    const n = Number(header);
    if (Number.isFinite(n) && n > 0) return Math.ceil(n);
  }
  try {
    const json = JSON.parse(body) as GeminiResponse;
    for (const d of json.error?.details ?? []) {
      if (d.retryDelay) {
        const s = parseFloat(d.retryDelay);
        if (Number.isFinite(s) && s > 0) return Math.ceil(s);
      }
    }
  } catch {
    // non-JSON body
  }
  return null;
}

export class GeminiProvider implements LLMProvider {
  readonly name = "gemini";

  async generate(
    messages: ChatMessage[],
    options: GenerateOptions = {}
  ): Promise<GenerationResult> {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new AIError(
        "not_configured",
        "Gemini is not configured. Add GEMINI_API_KEY to .env.local."
      );
    }

    const now = Date.now();
    if (now < cooldownUntil) {
      const left = Math.ceil((cooldownUntil - now) / 1000);
      throw new AIError(
        "rate_limited",
        `Gemini's free tier is resting. Try again in ${left}s.`,
        left
      );
    }

    const system = messages
      .filter((m) => m.role === "system")
      .map((m) => m.content)
      .join("\n\n");
    const user = messages
      .filter((m) => m.role === "user")
      .map((m) => m.content)
      .join("\n\n");

    const body = {
      systemInstruction: system ? { parts: [{ text: system }] } : undefined,
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: options.temperature ?? 0.5,
        maxOutputTokens: options.maxTokens ?? 8192,
      },
    };

    // Hard cap: the entire generate() call must finish within 40s so the route
    // (45s timeout) and Vercel (60s ceiling) never kill us mid-flight.
    const TIMEOUT_MS = 40000;
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(
        () => reject(new AIError("rate_limited", "generation_timeout")),
        TIMEOUT_MS
      );
    });

    const doWork = async (): Promise<GenerationResult> => {
      // Primary + one fallback only. Four models × two attempts burns the 60s
      // budget in retries alone.
      const chain = modelChain().slice(0, 2);
      let shortestRateDelay = Number.POSITIVE_INFINITY;
      let lastError: AIError = new AIError("unknown", "AI request failed.");

      for (const model of chain) {
        let res: Response;
        try {
          res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
            {
              method: "POST",
              headers: { "x-goog-api-key": key, "content-type": "application/json" },
              body: JSON.stringify(body),
              // Per-request TCP timeout so a hung connection can't block the chain.
              signal: AbortSignal.timeout(20000),
            }
          );
        } catch {
          lastError = new AIError("network", "Could not reach the AI provider.");
          continue;
        }

        if (res.status === 400 || res.status === 401 || res.status === 403) {
          const detail = await res.text().catch(() => "");
          console.error("[ai] Gemini auth error:", detail.slice(0, 400));
          throw new AIError(
            "auth",
            `The Gemini API key was rejected (${res.status}). ${detail.slice(0, 200)}`
          );
        }

        if (res.status === 404) {
          console.warn(`[ai] model ${model} unavailable (404) — trying next model.`);
          lastError = new AIError("unknown", `Model ${model} is not available for this key.`);
          continue;
        }

        if (res.status === 429 || res.status === 503) {
          const detail = await res.text().catch(() => "");
          const delay = retryDelaySeconds(res, detail) ?? (res.status === 429 ? 30 : 15);
          shortestRateDelay = Math.min(shortestRateDelay, delay);
          // Fail fast — no 30s sleep. The client already shows the cooldown.
          console.warn(`[ai] ${model} ${res.status} — falling back to next model.`);
          lastError = new AIError(
            "rate_limited",
            `Gemini is resting between bursts. Try again in ${delay}s.`,
            delay
          );
          continue;
        }

        if (!res.ok) {
          const detail = await res.text().catch(() => "");
          console.error(`[ai] ${model} ${res.status}:`, detail.slice(0, 400));
          lastError = new AIError("unknown", `Gemini error ${res.status}. ${detail.slice(0, 200)}`);
          continue;
        }

        const json = (await res.json()) as GeminiResponse;
        const text =
          json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
        if (!text) {
          const reason = json.candidates?.[0]?.finishReason;
          if (reason === "SAFETY" || reason === "PROHIBITED_CONTENT") {
            throw new AIError("blocked", "The AI provider refused this content.");
          }
          lastError = new AIError("unknown", "The AI provider returned an empty answer.");
          continue;
        }

        if (model !== chain[0]) {
          console.warn(`[ai] served by fallback model ${model}.`);
        }
        return {
          text,
          model,
          inputTokens: json.usageMetadata?.promptTokenCount ?? 0,
          outputTokens: json.usageMetadata?.candidatesTokenCount ?? 0,
        };
      }

      if (Number.isFinite(shortestRateDelay)) {
      // Cap the delay at 1 hour (3600s) so the UI doesn't show "22 hours"
      const delay = Math.min(Math.ceil(shortestRateDelay), 3600);
      cooldownUntil = Date.now() + delay * 1000;
      throw new AIError(
        "rate_limited",
        `AI service is resting. Try again in ${delay}s.`,
        delay
      );
    }
      throw lastError;
    };

    return Promise.race([doWork(), timeoutPromise]);
  }
}

let cached: LLMProvider | null = null;
export function getProvider(): LLMProvider {
  if (!cached) cached = new GeminiProvider();
  return cached;
}