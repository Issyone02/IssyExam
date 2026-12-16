"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Hint } from "@/components/ui/hint";

export function DeleteAccountCard({ email }: { email: string }) {
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const matches = typed.trim().toLowerCase() === email.toLowerCase();

  async function handleDelete() {
    if (!matches || busy) return;
    if (
      !window.confirm(
        "This permanently deletes your account, materials, questions and results. Continue?"
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch("/api/account/delete", { method: "POST" });
    const json = (await res.json().catch(() => null)) as
      | { ok?: boolean; message?: string }
      | null;
    if (res.ok && json?.ok) {
      window.location.assign("/");
      return;
    }
    setBusy(false);
    setError(
      res.status === 401
        ? "Your session expired. Log in again and retry."
        : json?.message ?? "Could not delete the account. Please try again or contact support."
    );
  }

  return (
    <div className="rounded-3xl border border-red-200 bg-white p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
        Delete account
        <Hint text="Erases your profile, materials, questions, results and stored files immediately. It cannot be undone." />
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Permanently removes your account, materials, tests and scores. This cannot be undone.
      </p>
      <label className="mt-4 block space-y-1 text-xs font-semibold text-slate-600">
        Type your email to confirm
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={email}
          className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-ink outline-none transition-colors placeholder:text-slate-400 focus:border-red-400 focus:ring-2 focus:ring-red-200"
        />
      </label>
      <button
        type="button"
        onClick={handleDelete}
        disabled={!matches || busy}
          className="inline-flex mt-4 items-center justify-center gap-2 rounded-full bg-red-600 px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-red-700 disabled:opacity-40"
      >
        {busy && (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
        )}
        {busy ? "Deleting..." : "Delete my account"}
      </button>
      {error && (
        <p role="alert" className="mt-3 rounded-2xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}