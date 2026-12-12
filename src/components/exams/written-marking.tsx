// src/components/exams/written-marking.tsx — REPLACE ENTIRE FILE
"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export function WrittenMarking({
  attemptId,
  status,
}: {
  attemptId: string;
  status: string;
}) {
  const router = useRouter();
  const ran = useRef(false);
  const [busy, setBusy] = useState(status === "pending");
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  async function run() {
    if (cooldown > 0) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/exams/mark-written", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ attemptId }),
    });
    const json = (await res.json().catch(() => null)) as
      | { ok?: boolean; message?: string; retryAfter?: number }
      | null;
    setBusy(false);
    if (res.ok && json?.ok) {
      router.refresh();
      return;
    }
    if (res.status === 429) {
      setCooldown(Math.max(5, Math.ceil(json?.retryAfter ?? 60)));
      setError(null);
      return;
    }
    setError(json?.message ?? "AI marking is unavailable right now. Your objective score stands.");
  }

  useEffect(() => {
    if (status === "pending" && !ran.current) {
      ran.current = true;
      void run();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  if (status === "done") return null;

  return (
    <div
      className={`rounded-3xl p-5 ring-1 ${
        busy ? "bg-brand-indigo-soft ring-brand-indigo/30" : "bg-amber-50 ring-amber-200"
      }`}
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-ink">
        {busy && (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-indigo border-t-transparent" />
        )}
        {busy
          ? "Marking your written answers against the rubric…"
          : cooldown > 0
            ? `Gemini is resting — retry unlocks in ${cooldown}s.`
            : "Written answers still need marking."}
      </p>
      <p className="mt-1 text-sm text-slate-600">
        {busy
          ? "The score above is provisional until theory and short answers are marked."
          : "Your objective score is final. Retry to mark the written answers."}
      </p>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      {!busy && (
        <button
          type="button"
          onClick={run}
          disabled={cooldown > 0}
          className="mt-3 rounded-full bg-ink px-5 py-2 text-sm font-bold text-lime transition-transform hover:scale-[1.02] disabled:opacity-60"
        >
          {cooldown > 0 ? `Resting ${cooldown}s` : "Retry AI marking"}
        </button>
      )}
    </div>
  );
}