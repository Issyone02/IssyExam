"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function RetryButton({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleRetry() {
    setLoading(true);
    await fetch(`/api/documents/${id}/process`, { method: "POST" }).catch(() => null);
    setLoading(false);
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleRetry}
      disabled={loading}
    className="inline-flex items-center justify-center gap-2 rounded-full border border-brand-indigo/30 bg-white px-4 py-2 text-xs font-semibold text-brand-indigo transition-colors hover:bg-brand-indigo-soft disabled:opacity-60"
    >
      {loading && (
        <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {loading ? "Processing..." : "Try again"}
    </button>
  );
}