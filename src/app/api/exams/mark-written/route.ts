import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { AIError, getProvider } from "@/lib/ai/provider";
import {
  buildMarkingMessages,
  normalizeMarkBatch,
  writtenMarkBatch,
  type WrittenTask,
} from "@/lib/ai/marking";

export const maxDuration = 120;

const Body = z.object({ attemptId: z.uuid() });

type AnswerRow = {
  question_id: string;
  response: { text?: string } | null;
  marks_max: number | null;
  questions: {
    type: string;
    statement: string;
    source_section_id: string;
    correct_value: {
      model_answer?: string;
      key_points?: string[];
      marks?: number;
      rubric?: {
        essentialPoints?: { point: string; marks: number }[];
        supportingPoints?: string[];
        commonMisconceptions?: string[];
      };
    } | null;
  } | null;
};

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false, error: "not_authenticated" }, { status: 401 });
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ ok: false, error: "invalid_request" }, { status: 400 });

  const { data: attempt } = await supabase
    .from("exam_attempts")
    .select("id, status, marking_status")
    .eq("id", body.data.attemptId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!attempt) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  if (attempt.status === "in_progress") {
    return NextResponse.json({ ok: false, error: "not_submitted" }, { status: 409 });
  }
  if (attempt.marking_status === "done") {
    return NextResponse.json({ ok: true, marked: 0, already: true });
  }

  const { data: answers } = await supabase
    .from("exam_answers")
    .select(
      "question_id, response, marks_max, questions(type, statement, source_section_id, correct_value)"
    )
    .eq("attempt_id", attempt.id)
    .in("marking_status", ["pending", "failed"]);
  const rows = (answers ?? []) as unknown as AnswerRow[];
  const written = rows.filter(
    (r) =>
      r.questions &&
      (r.questions.type === "short_answer" || r.questions.type === "theory") &&
      r.response?.text
  );
  if (written.length === 0) {
    await supabase.rpc("apply_written_marks", { p_attempt_id: attempt.id, p_results: [] });
    return NextResponse.json({ ok: true, marked: 0 });
  }

  const sectionIds = [...new Set(written.map((r) => r.questions!.source_section_id))];
  const { data: sections } = await supabase
    .from("document_sections")
    .select("id, content")
    .in("id", sectionIds);
  const excerpt = new Map(
    ((sections ?? []) as { id: string; content: string }[]).map((s) => [
      s.id,
      s.content.slice(0, 1600),
    ])
  );

  const tasks: WrittenTask[] = written.map((r) => {
    const q = r.questions!;
    const cv = q.correct_value ?? {};
    return {
      questionId: r.question_id,
      type: q.type as "short_answer" | "theory",
      statement: q.statement,
      marksMax: Number(r.marks_max ?? 1),
      modelAnswer: cv.model_answer ?? "",
      keyPoints: cv.key_points ?? [],
      essentialPoints: cv.rubric?.essentialPoints ?? [],
      supportingPoints: cv.rubric?.supportingPoints ?? [],
      misconceptions: cv.rubric?.commonMisconceptions ?? [],
      studentAnswer: (r.response?.text ?? "").slice(0, 4000),
      sourceExcerpt: excerpt.get(q.source_section_id) ?? "",
    };
  });

  let marks: z.infer<typeof writtenMarkBatch>["marks"] = [];
  try {
    const result = await getProvider().generate(buildMarkingMessages(tasks), {
      temperature: 0.2,
      maxTokens: 4096,
    });
    const parsed = writtenMarkBatch.safeParse(normalizeMarkBatch(JSON.parse(result.text)));
    if (parsed.success) marks = parsed.data.marks;
  } catch (err) {
    if (!(err instanceof AIError) && !(err instanceof SyntaxError)) {
      console.error("[mark] unexpected:", err);
    }
await supabase.rpc("apply_written_marks", { p_attempt_id: attempt.id, p_results: [] });
    const message =
      err instanceof AIError ? err.message : "The AI marking reply could not be read.";
    const retryAfter = err instanceof AIError ? err.retryAfterSeconds : undefined;
    return NextResponse.json(
      { ok: false, error: "marking_failed", message, retryAfter },
      { status: err instanceof AIError && err.kind === "rate_limited" ? 429 : 502 }
    );
  }

  const allowed = new Map(tasks.map((t) => [t.questionId, t.marksMax]));
  const results = marks
    .filter((m) => allowed.has(m.question_id))
    .map((m) => ({
      question_id: m.question_id,
      marks_awarded: Math.min(allowed.get(m.question_id)!, Math.max(0, m.marks_awarded)),
      feedback: m.feedback,
    }));

  const { error: applyError } = await supabase.rpc("apply_written_marks", {
    p_attempt_id: attempt.id,
    p_results: results,
  });
  if (applyError) {
    console.error("[mark] apply failed:", applyError.message);
    return NextResponse.json({ ok: false, error: "apply_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, marked: results.length });
}