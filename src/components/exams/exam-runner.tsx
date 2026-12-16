"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Hint, Tip } from "@/components/ui/hint";

export type RunnerQuestion = {
  id: string;
  type: string;
  statement: string;
  options: string[] | null;
  marksMax: number;
};

type Saved = { response: unknown; flagged: boolean };

function clock(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function ExamRunner({
  attemptId,
  materialName,
  endsAt,
  questions,
  initial,
}: {
  attemptId: string;
  materialName: string;
  endsAt: string;
  questions: RunnerQuestion[];
  initial: Record<string, Saved>;
}) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, unknown>>(() =>
    Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, v.response]))
  );
  const [flagged, setFlagged] = useState<Set<string>>(
    () => new Set(Object.entries(initial).filter(([, v]) => v.flagged).map(([k]) => k))
  );
  const [now, setNow] = useState(() => Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const submitLock = useRef(false);
  const endsMs = new Date(endsAt).getTime();
  const remaining = Math.max(0, endsMs - now);
  const expired = remaining <= 0;
  const current = questions[index];

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (expired) void submit(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expired]);

  function save(qid: string, response: unknown, isFlagged: boolean) {
    clearTimeout(timers.current[qid]);
    timers.current[qid] = setTimeout(() => {
      void createClient()
        .rpc("save_exam_answer", {
          p_attempt_id: attemptId,
          p_question_id: qid,
          p_response: response,
          p_flagged: isFlagged,
        })
        .then(() => undefined, () => undefined);
    }, 700);
  }

  function setAnswer(qid: string, response: unknown) {
    setAnswers((prev) => {
      const next = { ...prev, [qid]: response };
      save(qid, response, flagged.has(qid));
      return next;
    });
  }

  function toggleFlag(qid: string) {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(qid)) next.delete(qid);
      else next.add(qid);
      save(qid, answers[qid] ?? null, next.has(qid));
      return next;
    });
  }

  async function submit(auto: boolean) {
    if (submitLock.current) return;
    if (!auto) {
      const unanswered = questions.filter((q) => answers[q.id] == null).length;
      const warning =
        unanswered > 0
          ? `You have ${unanswered} unanswered question${unanswered === 1 ? "" : "s"}. Submit anyway?`
          : "Submit this examination?";
      if (!window.confirm(warning)) return;
    }
    submitLock.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await Promise.all(
        questions.map((q) =>
          createClient()
            .rpc("save_exam_answer", {
              p_attempt_id: attemptId,
              p_question_id: q.id,
              p_response: answers[q.id] ?? null,
              p_flagged: flagged.has(q.id),
            })
            .then(() => undefined, () => undefined)
        )
      );
      const res = await fetch("/api/exams/submit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ attemptId }),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean } | null;
      if ((res.ok && json?.ok) || res.status === 409) {
        router.push(`/exams/results/${attemptId}`);
        router.refresh();
        return;
      }
      setError("Submission was rejected. Your answers are saved — try submitting again.");
    } catch {
      setError("Network problem while submitting. Your answers are saved — try again.");
    }
    submitLock.current = false;
    setSubmitting(false);
  }

  const answered = (qid: string) => {
    const r = answers[qid] as Record<string, unknown> | null | undefined;
    if (r == null) return false;
    if (typeof r.text === "string") return r.text.trim().length > 0;
    return true;
  };
  const response = current ? (answers[current.id] as Record<string, unknown> | null) : null;
  const writtenText = typeof response?.text === "string" ? response.text : "";
  const wordCount = writtenText.trim() ? writtenText.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-4">
      <div className="dot-grid flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-ink p-5">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-lime">
            {expired ? "Time up — submitting" : "Examination in progress"}
          </p>
          <p className="truncate text-lg font-bold text-white">{materialName}</p>
          <p className="text-xs text-slate-400">
            Question {index + 1} of {questions.length} ·{" "}
            {questions.filter((q) => answered(q.id)).length} answered
          </p>
        </div>
        <span
          className={`rounded-full px-4 py-2 font-mono text-lg font-bold ${
            remaining < 60_000
              ? "bg-red-500 text-white"
              : remaining < 300_000
                ? "bg-amber-400 text-ink"
                : "bg-white/10 text-white"
          }`}
        >
          {clock(remaining)}
        </span>
      </div>

      {current && (
        <div className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-brand-indigo-soft px-2.5 py-0.5 text-xs font-bold text-brand-indigo">
              {current.type === "mcq"
                ? "Multiple choice"
                : current.type === "true_false"
                  ? "True or false"
                  : current.type === "fill_gap"
                    ? "Fill the gap"
                    : current.type === "short_answer"
                      ? "Short answer"
                      : "Theory"}
            </span>
            <span className="rounded-full bg-lime px-2.5 py-0.5 text-xs font-bold text-ink">
              {current.marksMax} mark{current.marksMax === 1 ? "" : "s"}
            </span>
            {(current.type === "theory" || current.type === "short_answer") && (
              <Hint text="Write in your own words. You are marked against the key points from your material, not exact wording." />
            )}
          </div>
          <p className="mt-3 whitespace-pre-wrap text-lg font-bold text-ink">{current.statement}</p>

          {current.type === "mcq" && current.options && (
            <div className="mt-5 space-y-2.5">
              {current.options.map((option, i) => {
                const selected = (response as { selectedIndex?: number } | null)?.selectedIndex === i;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setAnswer(current.id, { selectedIndex: i })}
                    className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
                      selected
                        ? "border-brand-indigo bg-brand-indigo-soft text-ink ring-1 ring-brand-indigo"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                        selected ? "bg-brand-indigo text-white" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {String.fromCharCode(65 + i)}
                    </span>
                    {option}
                  </button>
                );
              })}
            </div>
          )}

          {current.type === "true_false" && (
            <div className="mt-5 flex gap-3">
              {[true, false].map((value) => {
                const selected = (response as { answer?: boolean } | null)?.answer === value;
                return (
                  <button
                    key={String(value)}
                    type="button"
                    onClick={() => setAnswer(current.id, { answer: value })}
                    className={`flex-1 rounded-2xl border px-4 py-3 text-sm font-semibold transition-colors ${
                      selected
                        ? "border-brand-indigo bg-brand-indigo-soft text-ink ring-1 ring-brand-indigo"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {value ? "True" : "False"}
                  </button>
                );
              })}
            </div>
          )}

          {current.type === "fill_gap" && (
            <input
              value={writtenText}
              onChange={(e) => setAnswer(current.id, { text: e.target.value })}
              placeholder="Type the missing word or phrase"
              className="mt-5 h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-ink outline-none focus:border-brand-indigo focus:ring-2 focus:ring-brand-indigo/30"
            />
          )}

          {(current.type === "short_answer" || current.type === "theory") && (
            <div className="mt-5">
              <textarea
                value={writtenText}
                onChange={(e) => setAnswer(current.id, { text: e.target.value })}
                rows={current.type === "theory" ? 8 : 4}
                placeholder={
                  current.type === "theory"
                    ? "Write a full answer. Cover each key point you remember from your notes…"
                    : "Answer in two or three sentences, hitting the key points…"
                }
                className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-ink outline-none focus:border-brand-indigo focus:ring-2 focus:ring-brand-indigo/30"
              />
              <p className="mt-1 text-right text-xs text-slate-500">
                {wordCount} word{wordCount === 1 ? "" : "s"} · autosaved
              </p>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              disabled={index === 0}
              className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}
              disabled={index === questions.length - 1}
              className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              Next
            </button>
            <button
              type="button"
              onClick={() => toggleFlag(current.id)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                flagged.has(current.id)
                  ? "bg-amber-100 text-amber-800"
                  : "border border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
            >
              {flagged.has(current.id) ? "Flagged" : "Flag for review"}
            </button>
            <button
              type="button"
              onClick={() => setAnswer(current.id, null)}
              className="rounded-full px-4 py-2 text-sm text-slate-500 underline hover:text-slate-700"
            >
              Clear answer
            </button>
          </div>
        </div>
      )}

      <div className="rounded-3xl bg-white p-5 ring-1 ring-black/5">
        <p className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-500">
          Question map
          <Hint text="Green = answered, amber = flagged for review, grey = not answered, dark ring = the question on screen now." />
        </p>
        <div className="flex flex-wrap gap-2">
          {questions.map((q, i) => (
            <button
              key={q.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Question ${i + 1}`}
              className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                i === index
                  ? "bg-ink text-white ring-2 ring-brand-indigo"
                  : flagged.has(q.id)
                    ? "bg-amber-400 text-ink"
                    : answered(q.id)
                      ? "bg-lime text-ink"
                      : "bg-slate-100 text-slate-500"
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>
        {error && (
          <p role="alert" className="mt-3 rounded-2xl bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <Tip
          text="Sends every answered question for marking, then opens your results page."
          className="mt-4 w-full"
        >
          <button
            type="button"
            onClick={() => submit(false)}
            disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand-indigo px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-60"
          >
            {submitting && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            )}
            {submitting ? "Submitting..." : "Submit examination"}
          </button>
        </Tip>
      </div>
    </div>
  );
}