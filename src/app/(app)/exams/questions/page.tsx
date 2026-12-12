import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { UUID_PATTERN } from "@/lib/files";
import { QuestionCard, type QuestionRow } from "@/components/exams/question-card";
import { Reveal } from "@/components/effects/reveal";

export const dynamic = "force-dynamic";

const TYPE_ORDER: { key: string; label: string }[] = [
  { key: "mcq", label: "Multiple choice" },
  { key: "true_false", label: "True or false" },
  { key: "fill_gap", label: "Fill the gap" },
  { key: "short_answer", label: "Short answer" },
  { key: "theory", label: "Theory" },
];
const VALID = new Set(TYPE_ORDER.map((t) => t.key));

export default async function QuestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ doc?: string; type?: string }>;
}) {
  const { doc, type } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const docId = doc && UUID_PATTERN.test(doc) ? doc : null;
  const activeType = type && VALID.has(type) ? type : null;

  let query = supabase
    .from("questions")
    .select(
      "id, type, difficulty, statement, options, correct_index, correct_value, explanation, source_label, created_at"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(200);
  if (docId) query = query.eq("document_id", docId);
  if (activeType) query = query.eq("type", activeType);

  const [rowsRes, docRes] = await Promise.all([
    query,
    docId
      ? supabase.from("documents").select("name").eq("id", docId).maybeSingle()
      : Promise.resolve(null),
  ]);
  const rows = ((rowsRes.data ?? []) as (QuestionRow & { created_at: string })[]).map((r) => ({
    ...r,
    addedAt: r.created_at,
  }));
  const materialName = (docRes as { data: { name: string } | null } | null)?.data?.name ?? null;

  // Group by type in a fixed order; within each group keep oldest→newest.
  const grouped: { key: string; label: string; items: QuestionRow[] }[] = [];
  if (activeType) {
    const label = TYPE_ORDER.find((t) => t.key === activeType)?.label ?? activeType;
    grouped.push({ key: activeType, label, items: rows });
  } else {
    for (const t of TYPE_ORDER) {
      const items = rows.filter((r) => r.type === t.key);
      if (items.length > 0) grouped.push({ key: t.key, label: t.label, items });
    }
    const extra = rows.filter((r) => !VALID.has(r.type));
    if (extra.length > 0) grouped.push({ key: "other", label: "Other", items: extra });
  }

  const baseHref = docId ? `/exams/questions?doc=${docId}` : "/exams/questions";

  return (
    <div className="space-y-6">
      <Reveal>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Question bank</h1>
        <p className="mt-1 text-slate-600">
          {materialName ? (
            <>
              Questions written from{" "}
              <span className="font-semibold text-ink">{materialName}</span>.
            </>
          ) : (
            "Everything IssyExam has written from your materials, grouped by type and ordered by when each was generated."
          )}
        </p>
      </Reveal>

      {/* Type filter chips */}
      <Reveal delay={60}>
        <div className="flex flex-wrap gap-2">
          <Link
            href={baseHref}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              !activeType ? "bg-ink text-lime" : "bg-white text-slate-700 ring-1 ring-black/5 hover:bg-slate-100"
            }`}
          >
            All types
          </Link>
          {TYPE_ORDER.map((t) => (
            <Link
              key={t.key}
              href={`${baseHref}${baseHref.includes("?") ? "&" : "?"}type=${t.key}`}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                activeType === t.key
                  ? "bg-ink text-lime"
                  : "bg-white text-slate-700 ring-1 ring-black/5 hover:bg-slate-100"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </div>
      </Reveal>

      {rows.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 text-sm text-slate-600 ring-1 ring-black/5">
          {activeType
            ? `No ${TYPE_ORDER.find((t) => t.key === activeType)?.label.toLowerCase()} questions yet. Generate some from a ready material.`
            : "No questions yet. Generate your first set from a ready material."}
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.map((group) => (
            <section key={group.key}>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-ink">{group.label}</h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600">
                  {group.items.length}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Oldest first — newly generated questions appear at the bottom.
              </p>
              <div className="mt-3 space-y-3">
                {group.items.map((r, i) => (
                  <Reveal key={r.id} delay={Math.min(i, 5) * 50}>
                    <QuestionCard q={r} />
                  </Reveal>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}