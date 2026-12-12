"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Hint } from "@/components/ui/hint";

export type WeakTopic = {
  sectionId: string;
  documentId: string;
  label: string;
  materialName: string;
  percent: number;
  answered: number;
};

export function WeakTopics({ topics }: { topics: WeakTopic[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (topics.length === 0) return null;

  async function practise(t: WeakTopic) {
    setBusy(t.sectionId);
    setError(null);
    const { data, error: rpcError } = await createClient().rpc("start_exam_attempt", {
      p_document_id: t.documentId,
      p_count: 10,
      p_duration_minutes: 15,
      p_section_id: t.sectionId,
    });
    setBusy(null);
    const result = data as { ok: boolean; attempt_id?: string } | null;
    if (rpcError || !result?.ok || !result.attempt_id) {
      setError("Could not build a paper for that topic yet. Generate more questions from it first.");
      return;
    }
    router.push(`/exams/take/${result.attempt_id}`);
  }

  return (
    <section className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-bold text-ink">Practise your weakest topics</h2>
        <Hint text="Topics are the sections of your material. We average your marks per section across every marked test and surface the lowest ones." />
      </div>
      <p className="mt-1 text-sm text-slate-500">
        Lowest average marks first. One tap builds a paper from exactly that section.
      </p>
      <ul className="mt-4 space-y-3">
        {topics.map((t) => (
          <li
            key={t.sectionId}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4"
          >
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{t.label}</p>
              <p className="truncate text-xs text-slate-500">
                {t.materialName} · {t.answered} answer{t.answered === 1 ? "" : "s"} marked
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  t.percent >= 70
                    ? "bg-lime text-ink"
                    : t.percent >= 50
                      ? "bg-amber-100 text-amber-800"
                      : "bg-red-100 text-red-700"
                }`}
              >
                {t.percent}%
              </span>
              <button
                type="button"
                onClick={() => practise(t)}
                disabled={busy === t.sectionId}
                className="rounded-full bg-ink px-4 py-2 text-xs font-bold text-lime transition-transform hover:scale-[1.02] disabled:opacity-60"
              >
                {busy === t.sectionId ? "Building..." : "Practise this topic"}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
    </section>
  );
}