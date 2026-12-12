"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function RetakeButton({
  attemptId,
  label = "Retake same questions",
}: {
  attemptId: string;
  label?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRetake() {
    setLoading(true);
    setError(null);
    const { data, error: rpcError } = await createClient().rpc("retake_exam_attempt", {
      p_attempt_id: attemptId,
      p_duration_minutes: null,
    });
    setLoading(false);
    const result = data as { ok: boolean; attempt_id?: string } | null;
    if (rpcError || !result?.ok || !result.attempt_id) {
      setError("Could not start the retake. Please try again.");
      return;
    }
    router.push(`/exams/take/${result.attempt_id}`);
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        onClick={handleRetake}
        disabled={loading}
        className="rounded-full bg-ink px-5 py-2 text-sm font-bold text-lime transition-transform hover:scale-[1.02] disabled:opacity-60"
      >
        {loading ? "Starting..." : label}
      </button>
      {error && (
        <span role="alert" className="text-xs text-red-600">
          {error}
        </span>
      )}
    </span>
  );
}