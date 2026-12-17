// src/components/exams/generate-exam-form.tsx — REPLACE ENTIRE FILE
"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Hint } from "@/components/ui/hint";

type Mix = { mcq: number; true_false: number; fill_gap: number; short_answer: number; theory: number };

const PRESETS: { key: string; label: string; mix: Mix; hint: string }[] = [
  {
    key: "quick",
    label: "Quick Check",
    mix: { mcq: 8, true_false: 2, fill_gap: 0, short_answer: 0, theory: 0 },
    hint: "10 questions for a fast revision burst.",
  },
  {
    key: "standard",
    label: "Standard Practice",
    mix: { mcq: 12, true_false: 3, fill_gap: 3, short_answer: 2, theory: 0 },
    hint: "20 questions across types.",
  },
  {
    key: "exam",
    label: "Exam Mode",
    mix: { mcq: 20, true_false: 5, fill_gap: 5, short_answer: 5, theory: 5 },
    hint: "40 questions, full paper feel. Written in batches so nothing is lost.",
  },
];

const TYPE_FIELDS: { key: keyof Mix; label: string }[] = [
  { key: "mcq", label: "Multiple choice" },
  { key: "true_false", label: "True or false" },
  { key: "fill_gap", label: "Fill the gap" },
  { key: "short_answer", label: "Short answer" },
  { key: "theory", label: "Theory" },
];

const ERRORS: Record<string, string> = {
  generation_limit: "You have reached your daily limit of 5 free generations. Please come back tomorrow.",
  document_not_ready: "This material is not ready yet.",
  insufficient_content:
    "This material does not have enough readable content for those question types. Try fewer questions or upload richer notes.",
  invalid_ai_response: "The AI reply failed validation. Please try again.",
  not_configured: "AI is not configured on this server yet.",
  auth: "The AI key was rejected. Check the server configuration.",
  generation_timeout:
    "The AI took too long to respond. Tap Generate again — duplicates are skipped and only new questions count.",
};

export function GenerateExamForm({
  documentId,
  documentName,
}: {
  documentId: string;
  documentName: string;
}) {
  const [preset, setPreset] = useState("quick");
  const [mix, setMix] = useState<Mix>(PRESETS[0].mix);
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard" | "mixed">("mixed");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ created: number; requested: number; partial: boolean } | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  useEffect(() => {
    if (!loading) return;
    setElapsed(0);
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [loading]);

  function applyPreset(key: string) {
    setPreset(key);
    const found = PRESETS.find((p) => p.key === key);
    if (found) setMix(found.mix);
  }

  const total = mix.mcq + mix.true_false + mix.fill_gap + mix.short_answer + mix.theory;

  async function handleSubmit() {
    if (total < 1 || loading || cooldown > 0) return;
    setLoading(true);
    setError(null);
    setResult(null);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 55000);
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ documentId, mix, difficulty }),
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => null)) as
        | {
            ok?: boolean;
            created?: number;
            requested?: number;
            partial?: boolean;
            error?: string;
            message?: string;
            retryAfter?: number;
          }
        | null;
      if (res.ok && json?.ok) {
        setResult({
          created: json.created ?? 0,
          requested: json.requested ?? total,
          partial: Boolean(json.partial),
        });
        return;
      }
      if (res.status === 429) {
        setCooldown(Math.max(5, Math.ceil(json?.retryAfter ?? 60)));
        return;
      }
      setError(
        ERRORS[json?.error ?? ""] ??
          json?.message ??
          "Something went wrong. Please try again."
      );
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        setError(
          "That request took too long and was stopped. Try generating fewer theory questions, or tap Generate again — duplicates are skipped and only new questions count."
        );
      } else {
        setError("Network problem while generating. Please try again.");
      }
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  }

  return (
    <div className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
      <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: "#4d7c0f" }}>
        Step 2 — set the paper
        <Hint text="Writing a new question set spends 1 generation from your pass or free trial. Large papers are written in small batches and duplicates are filtered out automatically." />
      </p>
      <p className="mt-1 text-sm text-slate-600">
        Material: <span className="font-semibold text-ink">{documentName}</span>
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => applyPreset(p.key)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              preset === p.key
                ? "bg-brand-indigo text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setPreset("custom")}
          className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            preset === "custom"
              ? "bg-brand-indigo text-white"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}
        >
          Custom
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {PRESETS.find((p) => p.key === preset)?.hint ?? "Set your own mix below."}
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-5">
        {TYPE_FIELDS.map((f) => (
          <label key={f.key} className="space-y-1 text-xs font-semibold text-slate-600">
            {f.label}
            <input
              type="number"
              min={0}
              max={40}
              value={mix[f.key]}
              disabled={preset !== "custom"}
              onChange={(e) => {
                setPreset("custom");
                setMix((m) => ({
                  ...m,
                  [f.key]: Math.max(0, Math.min(40, Number(e.target.value) || 0)),
                }));
              }}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-sm font-normal text-ink outline-none focus:border-brand-indigo disabled:opacity-50"
            />
          </label>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="space-y-1 text-xs font-semibold text-slate-600">
          Difficulty
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-700"
          >
            <option value="mixed">Mixed</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={loading || total < 1 || cooldown > 0}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand-indigo px-6 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-60"
        >
          {loading && (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
          )}
          {cooldown > 0
            ? `Resting ${cooldown}s`
            : loading
              ? `Writing questions... ${elapsed}s`
              : `Generate ${total} question${total === 1 ? "" : "s"}`}
        </button>
      </div>

      {loading && (
        <p className="mt-3 text-xs text-slate-500">
          {total > 10
            ? "Large papers are written batch by batch — keep this tab open until the green panel appears."
            : "Reading your material and writing questions — keep this tab open."}
        </p>
      )}

      {cooldown > 0 && (
        <div className="mt-4 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
          <p className="flex items-center gap-2 text-sm font-semibold text-amber-800">
            <span className="font-mono text-base">{cooldown}s</span>
            Gemini&apos;s free tier is resting between bursts.
          </p>
          <p className="mt-1 text-sm text-amber-700">
            Nothing was lost and no generation was spent. The button unlocks automatically at zero
            — then press it once.
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-2xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {result && (
        <div className="mt-4 rounded-2xl bg-lime-bg p-4 text-sm text-ink">
          <p className="font-semibold">
            Saved {result.created} new question{result.created === 1 ? "" : "s"} from this material.
          </p>
          {result.partial && (
            <p className="mt-1 text-amber-800">
              {result.created} of {result.requested} requested were written before Gemini rested.
              Press Generate again to top up — duplicates are skipped and only new questions count.
            </p>
          )}
          <Link
            href={`/exams/questions?doc=${documentId}`}
            className="mt-2 inline-block rounded-full bg-ink px-4 py-2 text-xs font-bold text-lime"
          >
            Review questions
          </Link>
        </div>
      )}
    </div>
  );
}