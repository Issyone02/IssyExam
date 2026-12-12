import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { RetakeButton } from "@/components/exams/retake-button";
import { Reveal } from "@/components/effects/reveal";
import { TiltCard } from "@/components/effects/tilt-card";

export const dynamic = "force-dynamic";

type AttemptRow = {
  id: string;
  status: string;
  score_percent: number | null;
  total_count: number | null;
  duration_minutes: number;
  started_at: string;
  documents: { name: string } | { name: string }[] | null;
};

function scoreTone(p: number) {
  return p >= 70 ? "bg-lime text-ink" : p >= 50 ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700";
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (same(d, today)) return "Today";
  if (same(d, yesterday)) return "Yesterday";
  return formatDate(iso);
}

export default async function HistoryPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data } = await supabase
    .from("exam_attempts")
    .select(
      "id, status, score_percent, total_count, duration_minutes, started_at, documents(name)"
    )
    .eq("user_id", user.id)
    .order("started_at", { ascending: false })
    .limit(60);
  const rows = (data ?? []) as AttemptRow[];

  const groups: { label: string; items: AttemptRow[] }[] = [];
  for (const row of rows) {
    const label = dayLabel(row.started_at);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(row);
    else groups.push({ label, items: [row] });
  }

  return (
    <div className="space-y-6">
      <Reveal>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Exam history</h1>
        <p className="mt-1 text-slate-600">
          Every paper you have sat. Review any of them, or retake the same questions under a fresh
          timer — retakes never cost a generation.
        </p>
        <Link
          href="/exams/new"
          className="mt-3 inline-block rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
        >
          Back to exam generator
        </Link>
      </Reveal>

      {rows.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 text-sm text-slate-600 ring-1 ring-black/5">
          No exams yet.{" "}
          <Link href="/exams/new" className="font-semibold text-brand-indigo hover:underline">
            Start your first practice exam
          </Link>
          .
        </div>
      ) : (
        groups.map((group) => (
          <section key={group.label}>
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              {group.label}
            </h2>
            <ul className="mt-2 space-y-3">
              {group.items.map((row, i) => {
                const name = Array.isArray(row.documents)
                  ? row.documents[0]?.name
                  : row.documents?.name;
                const p = row.score_percent != null ? Math.round(Number(row.score_percent)) : null;
                return (
                  <li key={row.id}>
                    <Reveal delay={Math.min(i, 5) * 50}>
                      <TiltCard className="rounded-3xl bg-white ring-1 ring-black/5">
                      <div className="p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <Link
                              href={
                                row.status === "in_progress"
                                  ? `/exams/take/${row.id}`
                                  : `/exams/results/${row.id}`
                              }
                              className="block truncate font-bold text-ink hover:underline"
                            >
                              {name ?? "Practice exam"}
                            </Link>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {row.total_count ?? 0} questions · {row.duration_minutes} min ·{" "}
                              {new Date(row.started_at).toLocaleTimeString("en-GB", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>
                          {row.status === "in_progress" ? (
                            <span className="rounded-full bg-brand-indigo-soft px-2.5 py-0.5 text-xs font-bold text-brand-indigo">
                              In progress
                            </span>
                          ) : p != null ? (
                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${scoreTone(p)}`}>
                              {p}%
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          {row.status === "in_progress" ? (
                            <Link
                              href={`/exams/take/${row.id}`}
                              className="rounded-full bg-brand-indigo px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
                            >
                              Resume exam
                            </Link>
                          ) : (
                            <>
                              <Link
                                href={`/exams/results/${row.id}`}
                                className="rounded-full bg-brand-indigo px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
                              >
                                Review answers
                              </Link>
                              <RetakeButton attemptId={row.id} />
                            </>
                          )}
                        </div>
                      </div>
                      </TiltCard>
                    </Reveal>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}