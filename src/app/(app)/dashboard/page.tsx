import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAccessSummary } from "@/lib/access";
import { formatDate } from "@/lib/format";
import { TYPE_LABEL, unitLabel, type FileType } from "@/lib/files";
import { DashboardHero, type HeroState } from "@/components/app/dashboard-hero";
import { StreakCard, dayKeyOf } from "@/components/app/streak-card";
import { StatusBadge } from "@/components/materials/status-badge";
import { DeleteDocumentButton } from "@/components/materials/delete-document-button";
import { ScoreTrend } from "@/components/app/score-trend";
import { Hint } from "@/components/ui/hint";
import { Reveal } from "@/components/effects/reveal";
import { TiltCard } from "@/components/effects/tilt-card";
import { WeakTopics, type WeakTopic } from "@/components/app/weak-topics";

export const dynamic = "force-dynamic";

type DocRow = {
  id: string;
  name: string;
  file_type: FileType;
  status: string;
  page_count: number | null;
  created_at: string;
  storage_path: string;
  courses: { name: string } | { name: string }[] | null;
};

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm text-slate-500">{label}</p>
      <p className="text-2xl font-extrabold text-ink">{value}</p>
    </div>
  );
}

function scoreTone(p: number) {
  return p >= 70 ? "bg-lime text-ink" : p >= 50 ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700";
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [summary, courseRes, matCountRes, docsRes, genCountRes, gensRes, docDaysRes] =
    await Promise.all([
      getAccessSummary(supabase, user.id),
      supabase.from("courses").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      supabase.from("documents").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      supabase
        .from("documents")
        .select("id, name, file_type, status, page_count, created_at, storage_path, courses(name)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(3),
      supabase.from("exam_generations").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      supabase
        .from("exam_generations")
        .select("created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("documents")
        .select("created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

      const { data: attemptsRows } = await supabase
    .from("exam_attempts")
    .select("id, status, score_percent, submitted_at, documents(name)")
    .eq("user_id", user.id)
    .in("status", ["submitted", "expired"])
    .not("submitted_at", "is", null)
    .order("submitted_at", { ascending: true })
    .limit(50);

    const { data: weakRows } = await supabase
    .from("exam_answers")
    .select(
      "marks_awarded, marks_max, questions!inner(source_section_id, source_label, document_id, documents(name))"
    )
    .not("marks_awarded", "is", null);

  const docs = (docsRes.data ?? []) as DocRow[];
  const firstName = summary.fullName?.split(" ")[0] ?? "there";
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Lagos",
      hour: "numeric",
      hourCycle: "h23",
    }).format(new Date())
  );
  const courseCount = courseRes.count ?? 0;
  const materialCount = matCountRes.count ?? 0;
  const genCount = genCountRes.count ?? 0;

  const attempts = (attemptsRows ?? []) as {
    id: string;
    status: string;
    score_percent: number | null;
    submitted_at: string;
    documents: { name: string } | { name: string }[] | null;
  }[];
  const scored = attempts.filter((a) => a.score_percent != null);
  const taken = scored.length;
  const avg = taken
    ? Math.round(scored.reduce((n, a) => n + Number(a.score_percent), 0) / taken)
    : 0;
  const best = taken ? Math.max(...scored.map((a) => Number(a.score_percent))) : 0;
  const trend = scored.slice(-10).map((a) => ({
    percent: Math.round(Number(a.score_percent)),
    label: new Date(a.submitted_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
  }));
  const recentAttempts = scored.slice(-3).reverse();

    type WeakRow = {
    marks_awarded: number | null;
    marks_max: number | null;
    questions: {
      source_section_id: string;
      source_label: string;
      document_id: string;
      documents: { name: string } | { name: string }[] | null;
    };
  };
  const topicMap = new Map<string, { got: number; max: number; n: number; t: WeakTopic }>();
  for (const r of (weakRows ?? []) as unknown as WeakRow[]) {
    const q = r.questions;
    if (!q?.source_section_id || r.marks_max == null) continue;
    const cur = topicMap.get(q.source_section_id) ?? {
      got: 0,
      max: 0,
      n: 0,
      t: {
        sectionId: q.source_section_id,
        documentId: q.document_id,
        label: q.source_label,
        materialName: Array.isArray(q.documents)
          ? (q.documents[0]?.name ?? "Material")
          : (q.documents?.name ?? "Material"),
        percent: 0,
        answered: 0,
      },
    };
    cur.got += Number(r.marks_awarded ?? 0);
    cur.max += Number(r.marks_max);
    cur.n += 1;
    topicMap.set(q.source_section_id, cur);
  }
  const weakTopics: WeakTopic[] = [...topicMap.values()]
    .filter((v) => v.n >= 2 && v.max > 0)
    .map((v) => ({ ...v.t, percent: Math.round((v.got / v.max) * 100), answered: v.n }))
    .sort((a, b) => a.percent - b.percent)
    .slice(0, 3);

  const activeDays = [
    ...(docDaysRes.data ?? []).map((r: { created_at: string }) => dayKeyOf(r.created_at)),
    ...(gensRes.data ?? []).map((r: { created_at: string }) => dayKeyOf(r.created_at)),
  ];

  const readyDoc = docs.find((d) => d.status === "ready");
  const workingDoc = docs.find((d) => d.status === "uploaded" || d.status === "processing");

    let hero: HeroState;
  if (courseCount === 0) {
    hero = {
      eyebrow: "Let's set you up",
      title: "Create your first course",
      body: "A course keeps one subject's materials and practice tests together. It takes ten seconds.",
      primary: { label: "Add a course", href: "/courses" },
      secondary: { label: "How access works", href: "/access" },
    };
  } else if (materialCount === 0) {
    hero = {
      eyebrow: "Next step",
      title: "Upload your first material",
      body: "PDF, Word or PowerPoint. IssyExam reads it page by page so every future question can point back to its source.",
      primary: { label: "Upload material", href: "/materials/upload" },
      secondary: { label: "Browse courses", href: "/courses" },
    };
  } else if (!readyDoc && workingDoc) {
    hero = {
      eyebrow: "Almost there",
      title: workingDoc.name,
      body: "IssyExam is still reading your pages. This usually takes a few seconds.",
      primary: { label: "Watch progress", href: "/materials" },
      secondary: { label: "Upload another", href: "/materials/upload" },
    };
  } else if (readyDoc) {
    hero = {
      eyebrow: "Ready when you are",
      title: readyDoc.name,
      body: "Your pages are read and shelved. Open the preview to check exactly what IssyExam saw.",
      primary: { label: "Generate a practice exam", href: `/exams/new?doc=${readyDoc.id}` },
      secondary: { label: "Open material", href: `/materials/${readyDoc.id}` },
    };
  } else {
    hero = {
      eyebrow: "Pick up again",
      title: "Your materials",
      body: "Open your library to retry a failed file or upload something new.",
      primary: { label: "Open materials", href: "/materials" },
      secondary: { label: "Upload material", href: "/materials/upload" },
    };
  }

  const momentum =
    genCount > 0
      ? `You have generated ${genCount} practice ${genCount === 1 ? "exam" : "exams"}. Keep going.`
      : materialCount > 0
        ? "Your material is shelved. One tap from practice."
        : "Fresh start. Here is your shortest path to practice.";

  const activity = [
    ...docs.map((d) => ({ kind: "upload" as const, label: `Uploaded ${d.name}`, at: d.created_at })),
    ...(gensRes.data ?? []).map((g: { created_at: string }) => ({
      kind: "generate" as const,
      label: "Practice exam generated",
      at: g.created_at,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 4);

  const pass = summary.passes[0];
  const freeLeft = Math.max(0, summary.freeLimit - summary.freeUsed);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          {greeting(hour)}, {firstName}
        </h1>
        <p className="mt-1 text-slate-600">{momentum}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <DashboardHero state={hero} />
        </div>
        <div className="min-w-0">
          <StreakCard activeDays={activeDays} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-lime-bg px-5 py-4">
        <p className="text-sm font-semibold text-ink">
          {pass
            ? `${pass.plan ?? "Your"} pass — ${pass.generations_allowed - pass.generations_used} of ${pass.generations_allowed} generations left`
            : `Free trial — ${freeLeft} of ${summary.freeLimit} practice exams left`}
        </p>
        <span className="flex items-center gap-2">
          <Hint text="A generation = one time IssyExam writes new questions from your material. Sitting or retaking exams never spends one." />
          <Link href="/access" className="text-sm font-semibold text-brand-indigo hover:underline">
            Manage access
          </Link>
        </span>
      </div>

            <section className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-ink">Your progress</h2>
            <p className="text-sm text-slate-500">Scores from every marked test you have sat</p>
          </div>
          {taken > 0 && (
            <span className="rounded-full bg-lime px-3 py-1 text-xs font-bold text-ink">
              Average {avg}%
            </span>
          )}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Tests taken" value={String(taken)} />
          <Stat label="Average score" value={taken ? `${avg}%` : "--"} />
          <Stat label="Best score" value={taken ? `${best}%` : "--"} />
          <Stat label="Materials" value={String(materialCount)} />
        </div>
        {taken === 0 ? (
          <div className="mt-4 flex h-40 flex-col items-center justify-center gap-2 rounded-2xl bg-slate-100 text-center">
            <svg
              viewBox="0 0 24 24"
              className="h-6 w-6 text-slate-400"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 3v18h18" />
              <path d="m7 14 4-4 3 3 5-6" />
            </svg>
            <p className="max-w-xs text-sm text-slate-500">
              Your score trend appears here after your first marked test.
            </p>
          </div>
        ) : (
          <div className="mt-6">
            <ScoreTrend points={trend} />
            {taken === 1 && (
              <p className="mt-2 text-center text-xs text-slate-500">
                First score banked. Sit one more test to draw your trend line.
              </p>
            )}
          </div>
        )}
        {recentAttempts.length > 0 && (
          <div className="mt-6">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-ink">Recent attempts</h3>
              <Link
                href="/exams/history"
                className="text-sm font-semibold text-brand-indigo hover:underline"
              >
                See full history
              </Link>
            </div>
            <ul className="mt-2 divide-y divide-slate-100">
              {recentAttempts.map((a) => {
                const name = Array.isArray(a.documents) ? a.documents[0]?.name : a.documents?.name;
                const p = Math.round(Number(a.score_percent));
                return (
                  <li key={a.id}>
                    <Link
                      href={`/exams/results/${a.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg py-2.5 text-sm transition-colors hover:bg-slate-50"
                    >
                      <span className="min-w-0 flex-1 truncate font-medium text-ink">
                        {name ?? "Practice test"}
                      </span>
                      <span className="shrink-0 text-xs text-slate-500">
                        {formatDate(a.submitted_at)}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${scoreTone(p)}`}
                      >
                        {p}%
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      <WeakTopics topics={weakTopics} />

      <section>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink">My materials</h2>
          <Link href="/materials" className="text-sm font-semibold text-brand-indigo hover:underline">
            See all
          </Link>
        </div>
        {docs.length === 0 ? (
          <Link
            href="/materials/upload"
            className="mt-3 flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-slate-300 bg-white p-8 text-center transition-colors hover:border-brand-indigo"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-indigo-soft text-brand-indigo">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 16V4" />
                <path d="m6 10 6-6 6 6" />
                <path d="M4 20h16" />
              </svg>
            </span>
            <span className="font-semibold text-ink">Drop your course material here</span>
            <span className="rounded-full bg-brand-indigo px-5 py-2.5 text-sm font-semibold text-white">
              + Choose a file
            </span>
          </Link>
        ) : (
                    <ul className="mt-3 space-y-3">
            {docs.map((doc, i) => {
              const courseName = Array.isArray(doc.courses)
                ? doc.courses[0]?.name
                : doc.courses?.name;
              return (
                <li key={doc.id}>
                  <Reveal delay={i * 70}>
                    <TiltCard className="min-w-0 rounded-3xl bg-white ring-1 ring-black/5">
                      <div className="p-5">
                        <div className="flex items-center gap-4">
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-indigo-soft text-xs font-bold text-brand-indigo">
                            {TYPE_LABEL[doc.file_type]}
                          </span>
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/materials/${doc.id}`}
                              className="block truncate font-bold text-ink hover:underline"
                            >
                              {doc.name}
                            </Link>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {doc.page_count != null
                                ? unitLabel(doc.file_type, doc.page_count)
                                : "Waiting for pages"}
                              {courseName ? ` · ${courseName}` : ""} · {formatDate(doc.created_at)}
                            </p>
                          </div>
                          <StatusBadge status={doc.status} />
                        </div>
                        <div className="mt-4 flex gap-2">
                          <Link
                            href={`/materials/${doc.id}`}
                            className="rounded-full bg-brand-indigo px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-500"
                          >
                            Open
                          </Link>
                          <DeleteDocumentButton
                            id={doc.id}
                            name={doc.name}
                            storagePath={doc.storage_path}
                          />
                        </div>
                      </div>
                    </TiltCard>
                  </Reveal>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
        <h2 className="text-lg font-bold text-ink">Recent activity</h2>
        {activity.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            Nothing yet. Your uploads and practice tests will appear here.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {activity.map((a, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="flex min-w-0 items-center gap-2.5 text-ink">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-lime-deep" />
                  <span className="truncate">{a.label}</span>
                </span>
                <span className="shrink-0 text-xs text-slate-500">{formatDate(a.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}