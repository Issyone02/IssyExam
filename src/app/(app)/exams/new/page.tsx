import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { UUID_PATTERN } from "@/lib/files";
import { GenerateExamForm } from "@/components/exams/generate-exam-form";
import { StartExamForm } from "@/components/exams/start-exam-form";
import { Reveal } from "@/components/effects/reveal";
import { Spotlight } from "@/components/effects/spotlight";
import type { TypeCounts } from "@/components/exams/start-exam-form";

export const dynamic = "force-dynamic";

export default async function NewExamPage({
  searchParams,
}: {
  searchParams: Promise<{ doc?: string }>;
}) {
  const { doc } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: docs } = await supabase
    .from("documents")
    .select("id, name, status")
    .eq("user_id", user.id)
    .eq("status", "ready")
    .order("created_at", { ascending: false });
  const ready = docs ?? [];
  const selectedId = doc && UUID_PATTERN.test(doc) ? doc : null;
  const selected = ready.find((d) => d.id === selectedId) ?? null;
  const { data: bankRows } = await supabase
    .from("questions")
    .select("type")
    .eq("user_id", user.id)
    .eq("document_id", selected?.id ?? "00000000-0000-0000-0000-000000000000");
  const counts: TypeCounts = { mcq: 0, true_false: 0, fill_gap: 0, short_answer: 0, theory: 0 };
  for (const r of (bankRows ?? []) as { type: keyof TypeCounts }[]) {
    counts[r.type] = (counts[r.type] ?? 0) + 1;
  }
  const bankCount = Object.values(counts).reduce((n, v) => n + v, 0);

  return (
    <div className="space-y-6">
      <Reveal>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          Generate an exam
        </h1>
        <p className="mt-1 text-slate-600">
          Questions are written from your material only, and every one carries its source page.
        </p>
        <Link
          href="/exams/history"
          className="mt-3 inline-block rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
        >
          View exam history
        </Link>
      </Reveal>

      <Spotlight className="dot-grid rounded-3xl bg-ink" color="rgba(217,249,157,0.14)">
        <div className="p-6 sm:p-8">
          <p className="text-sm font-semibold text-lime">Step 1 — choose material</p>
          {ready.length === 0 ? (
            <p className="mt-3 text-sm text-slate-300">
              No ready materials yet.{" "}
              <Link href="/materials/upload" className="font-semibold text-lime hover:underline">
                Upload one first
              </Link>
              .
            </p>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              {ready.map((d) => (
                <Link
                  key={d.id}
                  href={`/exams/new?doc=${d.id}`}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                    selected?.id === d.id
                      ? "bg-lime text-ink"
                      : "bg-white/10 text-slate-200 hover:bg-white/20"
                  }`}
                >
                  {d.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      </Spotlight>

      {selected && (
        <>
          <Reveal delay={80}>
            <GenerateExamForm documentId={selected.id} documentName={selected.name} />
          </Reveal>
          <Reveal delay={140}>
            <StartExamForm documentId={selected.id} counts={counts} />
          </Reveal>
        </>
      )}
    </div>
  );
}