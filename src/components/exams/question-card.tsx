"use client";
import { useState } from "react";

type CorrectValue = {
  answer?: boolean;
  accepted?: string[];
  model_answer?: string;
  key_points?: string[];
  marks?: number;
  rubric?: { essentialPoints: { point: string; marks: number }[] };
};

export type QuestionRow = {
  id: string;
  type: string;
  difficulty: string;
  statement: string;
  options: string[] | null;
  correct_index: number | null;
  correct_value: CorrectValue | null;
  explanation: string;
  source_label: string;
  addedAt?: string;
};

const TYPE_LABELS: Record<string, string> = {
  mcq: "Multiple choice",
  true_false: "True or false",
  fill_gap: "Fill the gap",
  short_answer: "Short answer",
  theory: "Theory",
};

export function QuestionCard({ q }: { q: QuestionRow }) {
  const [open, setOpen] = useState(false);
  const cv = q.correct_value;
  const added = q.addedAt
    ? new Date(q.addedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : null;
  return (
    <div className="rounded-3xl bg-white p-5 ring-1 ring-black/5">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-brand-indigo-soft px-2.5 py-0.5 font-semibold text-brand-indigo">
          {TYPE_LABELS[q.type] ?? q.type}
        </span>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-600">
          {q.difficulty}
        </span>
        <span className="rounded-full bg-lime px-2.5 py-0.5 font-semibold text-ink">
          Source: {q.source_label}
        </span>
        {added && (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-500">
            Added {added}
          </span>
        )}
      </div>
      <p className="mt-3 whitespace-pre-wrap font-semibold text-ink">{q.statement}</p>

      {!open && q.options && (
        <ul className="mt-3 space-y-2">
          {q.options.map((o, i) => (
            <li key={i} className="rounded-2xl border border-slate-200 px-4 py-2 text-sm text-slate-700">
              {String.fromCharCode(65 + i)}. {o}
            </li>
          ))}
        </ul>
      )}

      {open && (
        <div className="mt-3 space-y-2 text-sm">
          {q.type === "mcq" && q.options && (
            <ul className="space-y-2">
              {q.options.map((o, i) => (
                <li
                  key={i}
                  className={`rounded-2xl px-4 py-2 ${
                    i === q.correct_index
                      ? "bg-lime font-semibold text-ink"
                      : "border border-slate-200 text-slate-600"
                  }`}
                >
                  {String.fromCharCode(65 + i)}. {o}
                </li>
              ))}
            </ul>
          )}
          {q.type === "true_false" && (
            <p className="rounded-2xl bg-lime px-4 py-2 font-semibold text-ink">
              Answer: {cv?.answer ? "True" : "False"}
            </p>
          )}
          {q.type === "fill_gap" && (
            <p className="rounded-2xl bg-lime px-4 py-2 font-semibold text-ink">
              Accepted: {(cv?.accepted ?? []).join(" / ")}
            </p>
          )}
          {(q.type === "short_answer" || q.type === "theory") && (
            <div className="rounded-2xl bg-slate-50 p-4 text-slate-700">
              <p className="font-semibold text-ink">Model answer</p>
              <p className="mt-1 whitespace-pre-wrap">{cv?.model_answer}</p>
              {q.type === "theory" && cv?.rubric?.essentialPoints && (
                <>
                  <p className="mt-3 font-semibold text-ink">Marking points ({cv.marks} marks)</p>
                  <ul className="mt-1 list-disc space-y-1 pl-5">
                    {cv.rubric.essentialPoints.map((p, i) => (
                      <li key={i}>
                        {p.point} ({p.marks})
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {q.type === "short_answer" && cv?.key_points && (
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {cv.key_points.map((k, i) => (
                    <li key={i}>{k}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {q.explanation && <p className="text-slate-600">{q.explanation}</p>}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="mt-4 rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100"
      >
        {open ? "Hide answer" : "Show answer"}
      </button>
    </div>
  );
}