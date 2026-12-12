import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ExamRunner, type RunnerQuestion } from "@/components/exams/exam-runner";

export const dynamic = "force-dynamic";

type RawQuestion = {
  id: string;
  type: string;
  statement: string;
  options: string[] | null;
  correct_value: { key_points?: string[]; marks?: number } | null;
};

function marksFor(q: RawQuestion): number {
  if (q.type === "short_answer") return Math.max(1, q.correct_value?.key_points?.length ?? 1);
  if (q.type === "theory") return Math.max(1, q.correct_value?.marks ?? 1);
  return 1;
}

export default async function TakeExamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: attempt } = await supabase
    .from("exam_attempts")
    .select("id, status, ends_at, question_ids, documents(name)")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!attempt) redirect("/exams/new");
  if (attempt.status !== "in_progress") redirect(`/exams/results/${id}`);

  const questionIds = (attempt.question_ids ?? []) as string[];
  const [questionsRes, answersRes] = await Promise.all([
    supabase
      .from("questions")
      .select("id, type, statement, options, correct_value")
      .in("id", questionIds),
    supabase
      .from("exam_answers")
      .select("question_id, response, flagged")
      .eq("attempt_id", id),
  ]);

  const byId = new Map(((questionsRes.data ?? []) as RawQuestion[]).map((q) => [q.id, q]));
  const questions: RunnerQuestion[] = questionIds
    .map((qid) => byId.get(qid))
    .filter((q): q is RawQuestion => Boolean(q))
    .map((q) => ({
      id: q.id,
      type: q.type,
      statement: q.statement,
      options: q.options,
      marksMax: marksFor(q),
    }));

  const initial: Record<string, { response: unknown; flagged: boolean }> = {};
  for (const a of (answersRes.data ?? []) as {
    question_id: string;
    response: unknown;
    flagged: boolean;
  }[]) {
    initial[a.question_id] = { response: a.response, flagged: a.flagged };
  }

  const docs = attempt.documents as unknown as { name?: string } | { name?: string }[] | null;
  const materialName = Array.isArray(docs)
    ? (docs[0]?.name ?? "your material")
    : (docs?.name ?? "your material");

  return (
    <ExamRunner
      attemptId={attempt.id}
      materialName={materialName}
      endsAt={attempt.ends_at}
      questions={questions}
      initial={initial}
    />
  );
}