import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Reveal } from "@/components/effects/reveal";
import { Hint } from "@/components/ui/hint";
import { RetakeButton } from "@/components/exams/retake-button";
import { WrittenMarking } from "@/components/exams/written-marking";

export const dynamic = "force-dynamic";

type Feedback = { covered?: string[]; missed?: string[]; comment?: string };
type AnswerRow = {
  question_id: string;
  response: { text?: string; selectedIndex?: number; answer?: boolean } | null;
  is_correct: boolean | null;
  marks_awarded: number | null;
  marks_max: number | null;
  marking_status: string;
  feedback: Feedback | null;
};
type QuestionRow = {
  id: string;
  type: string;
  statement: string;
  options: string[] | null;
  correct_index: number | null;
  correct_value: {
    answer?: boolean;
    accepted?: string[];
    model_answer?: string;
    key_points?: string[];
  } | null;
  explanation: string;
  source_label: string;
};

function answerText(q: QuestionRow, r: AnswerRow["response"]): string {
  if (!r) return "Not answered";
  if (q.type === "mcq" && q.options && typeof r.selectedIndex === "number")
    return `${String.fromCharCode(65 + r.selectedIndex)}. ${q.options[r.selectedIndex] ?? ""}`;
  if (q.type === "true_false" && typeof r.answer === "boolean") return r.answer ? "True" : "False";
  if (typeof r.text === "string") return r.text.trim() || "Not answered";
  return "Not answered";
}
function correctText(q: QuestionRow): string {
  if (q.type === "mcq" && q.options && q.correct_index != null)
    return `${String.fromCharCode(65 + q.correct_index)}. ${q.options[q.correct_index] ?? ""}`;
  if (q.type === "true_false") return q.correct_value?.answer ? "True" : "False";
  if (q.type === "fill_gap") return (q.correct_value?.accepted ?? []).join(" / ");
  return "";
}

export default async function ResultsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: attempt } = await supabase
    .from("exam_attempts")
    .select(
      "id, document_id, status, marking_status, score_percent, correct_count, total_count, question_ids, documents(name)"
    )
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!attempt) redirect("/exams/new");
  if (attempt.status === "in_progress") redirect(`/exams/take/${id}`);

  const questionIds = (attempt.question_ids ?? []) as string[];
  const [questionsRes, answersRes] = await Promise.all([
    supabase
      .from("questions")
      .select(
        "id, type, statement, options, correct_index, correct_value, explanation, source_label"
      )
      .in("id", questionIds),
    supabase
      .from("exam_answers")
      .select(
        "question_id, response, is_correct, marks_awarded, marks_max, marking_status, feedback"
      )
      .eq("attempt_id", id),
  ]);
  const qById = new Map(((questionsRes.data ?? []) as QuestionRow[]).map((q) => [q.id, q]));
  const aById = new Map(((answersRes.data ?? []) as AnswerRow[]).map((a) => [a.question_id, a]));

  let full = 0,
    partial = 0,
    zero = 0,
    unanswered = 0;
  for (const qid of questionIds) {
    const a = aById.get(qid);
    if (!a || a.response == null || (typeof a.response.text === "string" && !a.response.text.trim()))
      unanswered++;
    else if (a.marks_awarded != null && a.marks_max != null && a.marks_awarded >= a.marks_max) full++;
    else if (a.marks_awarded != null && a.marks_awarded > 0) partial++;
    else zero++;
  }
  const percent = Number(attempt.score_percent ?? 0);
const docs = attempt.documents as unknown as { name?: string } | { name?: string }[] | null;
const materialName = Array.isArray(docs) ? docs[0]?.name : docs?.name;

  return (
    <div className="space-y-6">
      <Reveal>
        <div className="dot-grid rounded-3xl bg-ink p-6 sm:p-8">
          <p className="text-sm font-semibold text-lime">
            {attempt.status === "expired" ? "Time expired — auto-submitted" : "Examination submitted"}
          </p>
          <p className="mt-2 truncate text-2xl font-extrabold text-white">{materialName}</p>
          <p className="mt-4 text-6xl font-extrabold text-lime">{percent}%</p>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-lime px-3 py-1 text-ink">{full} full marks</span>
            <span className="rounded-full bg-amber-400/20 px-3 py-1 text-amber-200">{partial} partial</span>
            <span className="rounded-full bg-red-400/20 px-3 py-1 text-red-200">{zero} incorrect</span>
            <span className="rounded-full bg-white/10 px-3 py-1 text-slate-200">{unanswered} unanswered</span>
            <Hint text="Score is marks-based: each question carries its own marks. Objective questions are marked instantly; written answers are marked by AI against your material's rubric." />
          </div>
        </div>
      </Reveal>

      <WrittenMarking attemptId={attempt.id} status={attempt.marking_status ?? "done"} />

      <div className="space-y-3">
        {questionIds.map((qid, i) => {
          const q = qById.get(qid);
          const a = aById.get(qid);
          if (!q) return null;
          const written = q.type === "theory" || q.type === "short_answer";
          const fb = a?.feedback;
          const state =
            a?.response == null
              ? "unanswered"
              : a?.marks_awarded != null && a?.marks_max != null && a.marks_awarded >= a.marks_max
                ? "correct"
                : a?.marks_awarded != null && a.marks_awarded > 0
                  ? "partial"
                  : "incorrect";
          return (
            <Reveal key={qid} delay={Math.min(i, 6) * 50}>
              <div className="rounded-3xl bg-white p-5 ring-1 ring-black/5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold ${
                      state === "correct"
                        ? "bg-lime text-ink"
                        : state === "partial"
                          ? "bg-amber-100 text-amber-800"
                          : state === "incorrect"
                            ? "bg-red-100 text-red-700"
                            : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {state}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-600">
                    Q{i + 1}
                  </span>
                  {a?.marks_max != null && (
                    <span className="rounded-full bg-brand-indigo-soft px-2.5 py-0.5 font-bold text-brand-indigo">
                      {a.marks_awarded ?? "–"}/{a.marks_max} marks
                    </span>
                  )}
                  <span className="rounded-full bg-lime px-2.5 py-0.5 font-semibold text-ink">
                    Source: {q.source_label}
                  </span>
                </div>
                <p className="mt-3 whitespace-pre-wrap font-semibold text-ink">{q.statement}</p>

                <div className="mt-3 space-y-1 text-sm">
                  <p className="text-slate-600">
                    Your answer:{" "}
                    <span className="whitespace-pre-wrap font-semibold text-ink">
                      {answerText(q, a?.response ?? null)}
                    </span>
                  </p>
                  {!written && state !== "correct" && (
                    <p className="text-slate-600">
                      Correct answer:{" "}
                      <span className="font-semibold" style={{ color: "#4d7c0f" }}>
                        {correctText(q)}
                      </span>
                    </p>
                  )}
                  {!written && q.explanation && <p className="text-slate-500">{q.explanation}</p>}
                </div>

                {written && (
                  <div className="mt-4 rounded-2xl bg-slate-50 p-4">
                    {a?.marking_status === "pending" || a?.marking_status === "failed" ? (
                      <p className="text-sm text-slate-600">Awaiting AI marking…</p>
                    ) : fb ? (
                      <div className="space-y-3 text-sm">
                        {(fb.covered?.length ?? 0) > 0 && (
                          <div>
                            <p className="font-semibold" style={{ color: "#4d7c0f" }}>
                              Points you covered
                            </p>
                            <ul className="mt-1 space-y-1">
                              {fb!.covered!.map((p, k) => (
                                <li key={k} className="flex gap-2 text-slate-700">
                                  <span className="text-lime-deep">✓</span>
                                  {p}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {(fb.missed?.length ?? 0) > 0 && (
                          <div>
                            <p className="font-semibold text-amber-700">Points you missed</p>
                            <ul className="mt-1 space-y-1">
                              {fb!.missed!.map((p, k) => (
                                <li key={k} className="flex gap-2 text-slate-700">
                                  <span className="text-amber-500">!</span>
                                  {p}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {fb.comment && <p className="text-slate-600">{fb.comment}</p>}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-600">No feedback recorded.</p>
                    )}
                    {q.correct_value?.model_answer && (
                      <details className="mt-3">
                        <summary className="cursor-pointer text-sm font-semibold text-brand-indigo">
                          Show model answer
                        </summary>
                        <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                          {q.correct_value.model_answer}
                        </p>
                      </details>
                    )}
                  </div>
                )}
              </div>
            </Reveal>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <RetakeButton attemptId={attempt.id} />
        <Link
          href={`/exams/new?doc=${attempt.document_id}`}
          className="rounded-full bg-brand-indigo px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Generate a fresh paper
        </Link>
        <Link
          href="/exams/history"
          className="rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
        >
          Exam history
        </Link>
      </div>
    </div>
  );
}