"use client";
import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Hint } from "@/components/ui/hint";

export type TypeCounts = {
  mcq: number;
  true_false: number;
  fill_gap: number;
  short_answer: number;
  theory: number;
};

const DURATIONS = [10, 15, 30, 45, 60];

const TYPE_OPTIONS: {
  key: string;
  label: string;
  hint: string;
  types: (keyof TypeCounts)[];
icon: (cls: string) => React.JSX.Element;
}[] = [
  {
    key: "all",
    label: "All types (mixed)",
    hint: "A realistic paper, like your real exam",
    types: ["mcq", "true_false", "fill_gap", "short_answer", "theory"],
    icon: (cls) => (
      <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    key: "objective",
    label: "Objective only",
    hint: "MCQ, True/False, Fill the gap",
    types: ["mcq", "true_false", "fill_gap"],
    icon: (cls) => (
      <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <path d="m9 11 3 3L22 4" />
      </svg>
    ),
  },
  {
    key: "written",
    label: "Written only",
    hint: "Short answer + theory",
    types: ["short_answer", "theory"],
    icon: (cls) => (
      <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
      </svg>
    ),
  },
  {
    key: "mcq",
    label: "MCQ only",
    hint: "Multiple choice questions",
    types: ["mcq"],
    icon: (cls) => (
      <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="3" fill="currentColor" />
      </svg>
    ),
  },
  {
    key: "true_false",
    label: "True / false only",
    hint: "Two-option statements",
    types: ["true_false"],
    icon: (cls) => (
      <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="3" y="6" width="18" height="12" rx="6" />
        <circle cx="9" cy="12" r="3" fill="currentColor" />
      </svg>
    ),
  },
  {
    key: "fill_gap",
    label: "Fill the gap only",
    hint: "Complete the missing word",
    types: ["fill_gap"],
    icon: (cls) => (
      <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M4 17h16" />
        <path d="M4 7h10" />
      </svg>
    ),
  },
  {
    key: "short_answer",
    label: "Short answer only",
    hint: "2–3 sentence responses",
    types: ["short_answer"],
    icon: (cls) => (
      <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
  {
    key: "theory",
    label: "Theory only",
    hint: "Full essay-style questions",
    types: ["theory"],
    icon: (cls) => (
      <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
  },
];

const LABELS: Record<keyof TypeCounts, string> = {
  mcq: "MCQ",
  true_false: "True/False",
  fill_gap: "Fill gap",
  short_answer: "Short answer",
  theory: "Theory",
};

type Option = { key: string; label: string; hint?: string; icon?: (cls: string) => React.JSX.Element };

// Detects mobile: uses a media query so it stays in sync with CSS breakpoints.
function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    setIsMobile(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return isMobile;
}

function FancySelect({
  label,
  options,
  value,
  onChange,
  width = "min-w-[180px]",
}: {
  label: string;
  options: Option[];
  value: string;
  onChange: (key: string) => void;
  width?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  const selected = options.find((o) => o.key === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    // Lock body scroll on mobile while sheet is open.
    if (isMobile) document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
      if (isMobile) document.body.style.overflow = "";
    };
  }, [open, isMobile]);

  // Mobile: bottom sheet
  if (isMobile) {
    return (
      <div className="w-full" ref={wrapRef}>
        <label className="block text-xs font-semibold text-slate-600">{label}</label>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="listbox"
          className="mt-1 flex h-12 w-full items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-left text-sm font-medium text-ink shadow-sm"
        >
          {selected.icon && (
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-indigo-soft text-brand-indigo">
              {selected.icon("h-4 w-4")}
            </span>
          )}
          <span className="flex-1 truncate">{selected.label}</span>
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4 text-slate-400"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        {open && (
          <div className="fixed inset-0 z-50 flex items-end">
            <div
              className="absolute inset-0 bg-black/40"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <div className="relative w-full max-h-[80vh] overflow-y-auto rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)]">
              <div className="sticky top-0 bg-white pt-2 pb-3 text-center">
                <div className="mx-auto h-1 w-10 rounded-full bg-slate-300" />
                <p className="mt-3 px-4 text-sm font-bold text-ink">{label}</p>
              </div>
              <div className="px-3 pb-4">
                {options.map((o) => {
                  const active = o.key === value;
                  return (
                    <button
                      key={o.key}
                      type="button"
                      onClick={() => {
                        onChange(o.key);
                        setOpen(false);
                      }}
                      className={`flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-left transition-colors ${
                        active ? "bg-brand-indigo-soft" : "hover:bg-slate-50"
                      }`}
                    >
                      {o.icon && (
                        <span
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            active ? "bg-brand-indigo text-white" : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {o.icon("h-5 w-5")}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-sm font-semibold ${
                            active ? "text-brand-indigo" : "text-ink"
                          }`}
                        >
                          {o.label}
                        </span>
                        {o.hint && <span className="block text-xs text-slate-500">{o.hint}</span>}
                      </span>
                      {active && (
                        <svg
                          viewBox="0 0 24 24"
                          className="mt-1 h-5 w-5 shrink-0 text-brand-indigo"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                        >
                          <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Desktop: upward-floating menu
  return (
    <div className="relative" ref={wrapRef}>
      <label className="block text-xs font-semibold text-slate-600">{label}</label>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`mt-1 flex h-11 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 text-left text-sm font-medium text-ink shadow-sm transition-colors hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-indigo/30 ${width}`}
      >
        {selected.icon && (
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-brand-indigo-soft text-brand-indigo">
            {selected.icon("h-3.5 w-3.5")}
          </span>
        )}
        <span className="flex-1 truncate">{selected.label}</span>
        <svg
          viewBox="0 0 24 24"
          className={`h-4 w-4 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 bottom-full z-30 mb-2 w-[280px] overflow-hidden rounded-2xl border border-slate-200 bg-white py-1.5 shadow-xl ring-1 ring-black/5"
        >
          {options.map((o) => {
            const active = o.key === value;
            return (
              <button
                key={o.key}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(o.key);
                  setOpen(false);
                }}
                className={`flex w-full items-start gap-3 px-3 py-2.5 text-left transition-colors ${
                  active ? "bg-brand-indigo-soft" : "hover:bg-slate-50"
                }`}
              >
                {o.icon && (
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                      active ? "bg-brand-indigo text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {o.icon("h-4 w-4")}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span
                    className={`block text-sm font-semibold ${
                      active ? "text-brand-indigo" : "text-ink"
                    }`}
                  >
                    {o.label}
                  </span>
                  {o.hint && <span className="block text-xs text-slate-500">{o.hint}</span>}
                </span>
                {active && (
                  <svg
                    viewBox="0 0 24 24"
                    className="mt-1.5 h-4 w-4 shrink-0 text-brand-indigo"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function StartExamForm({ documentId, counts }: { documentId: string; counts: TypeCounts }) {
  const router = useRouter();
  const [typeKey, setTypeKey] = useState("all");
  const [duration, setDuration] = useState(15);
  const [count, setCount] = useState(10);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const opt = TYPE_OPTIONS.find((o) => o.key === typeKey) ?? TYPE_OPTIONS[0];
  const available = opt.types.reduce((n, t) => n + (counts[t] ?? 0), 0);
  const total = Object.values(counts).reduce((n, v) => n + v, 0);

  if (total === 0) return null;

  function changeType(key: string) {
    setTypeKey(key);
    const nextOpt = TYPE_OPTIONS.find((o) => o.key === key) ?? TYPE_OPTIONS[0];
    const nextAvailable = nextOpt.types.reduce((n, t) => n + (counts[t] ?? 0), 0);
    setCount((c) => Math.min(c, Math.max(1, nextAvailable)));
  }

  const countOptions =
    available > 0
      ? [...new Set([10, 20, 30, available])].filter((n) => n <= available).sort((a, b) => a - b)
      : [0];

  const countOpts: Option[] = countOptions.map((n) => ({
    key: String(n),
    label: n === available && n > 0 ? `All (${n})` : `${n} questions`,
    hint:
      n === 10
        ? "Quick burst"
        : n === 20
          ? "Standard practice"
          : n === 30
            ? "Long session"
            : n === available
              ? `Every question in your bank`
              : undefined,
    icon: (cls: string): React.JSX.Element => (
      <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M9 11l3 3L22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    ),
  }));

  const durationOpts: Option[] = DURATIONS.map((d) => ({
    key: String(d),
    label: `${d} minutes`,
    hint:
      d === 10
        ? "Quick check"
        : d === 15
          ? "Standard"
          : d === 30
            ? "Full practice"
            : d === 45
              ? "Long session"
              : "Full exam",
    icon: (cls: string): React.JSX.Element => (
      <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" strokeLinecap="round" />
      </svg>
    ),
  }));

  async function handleStart() {
    setLoading(true);
    setError(null);
    const { data, error: rpcError } = await createClient().rpc("start_exam_attempt", {
      p_document_id: documentId,
      p_count: count,
      p_duration_minutes: duration,
      p_types: opt.types,
    });
    setLoading(false);
    const result = data as { ok: boolean; attempt_id?: string; reason?: string } | null;
    if (rpcError || !result?.ok) {
      console.error("[exam] start failed:", rpcError?.message ?? result?.reason);
      setError(
        result?.reason === "no_questions"
          ? `Your bank has no ${opt.label.toLowerCase().replace(" only", "")} questions for this material yet. Generate some first.`
          : "Could not start the examination. Please try again."
      );
      return;
    }
    router.push(`/exams/take/${result.attempt_id}`);
  }

  const breakdown = (Object.keys(counts) as (keyof TypeCounts)[])
    .filter((k) => counts[k] > 0)
    .map((k) => `${counts[k]} ${LABELS[k]}`)
    .join(" · ");

  return (
    <div className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
      <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: "#4d7c0f" }}>
        Or sit a timed exam from your question bank
        <Hint text="Picks questions at random from what was already written for this material. Sitting exams is completely free." />
      </p>
      <p className="mt-1 text-sm text-slate-600">
        {total} question{total === 1 ? "" : "s"} in your bank:{" "}
        <span className="font-semibold text-ink">{breakdown}</span>. Retakes never cost a
        generation.
      </p>

      <div className="mt-5 grid gap-3 sm:flex sm:flex-wrap sm:items-end sm:gap-3">
        <FancySelect
          label="Question types"
          options={TYPE_OPTIONS}
          value={typeKey}
          onChange={changeType}
          width="min-w-[220px]"
        />
        <FancySelect
          label="Questions"
          options={countOpts}
          value={String(count)}
          onChange={(v) => setCount(Number(v))}
          width="min-w-[160px]"
        />
        <FancySelect
          label="Duration"
          options={durationOpts}
          value={String(duration)}
          onChange={(v) => setDuration(Number(v))}
          width="min-w-[160px]"
        />
        <button
          type="button"
          onClick={handleStart}
          disabled={loading || available === 0}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-bold text-lime transition-transform hover:scale-[1.02] disabled:opacity-60 sm:shrink-0"
        >
          {loading && (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-lime border-t-transparent" />
          )}
          {loading ? "Starting..." : "Start timed exam"}
        </button>
      </div>

      {available === 0 && (
        <p className="mt-2 text-xs text-amber-700">
          Your bank has no {opt.label.toLowerCase()} questions for this material — generate
           first.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-2xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}