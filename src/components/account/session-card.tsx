"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function SessionCard({ email }: { email: string }) {
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.assign("/");
  }

  return (
    <div className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-ink">Session</h2>
          <p className="mt-1 truncate text-sm text-slate-600">
            Signed in as <span className="font-semibold text-ink">{email}</span> on this device.
          </p>
        </div>
        {!confirming && (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="rounded-full bg-red-600 px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-red-700"
          >
            Log out
          </button>
        )}
      </div>

      {confirming && (
        <div className="mt-4 rounded-2xl bg-red-50 p-4 ring-1 ring-red-200">
          <p className="text-sm font-semibold text-red-700">
            Sign out of IssyExam on this device?
          </p>
          <p className="mt-1 text-sm text-red-600">
            An examination in progress keeps its timer running and can be resumed when you log
            back in. Any unsaved profile edits on this page will be lost.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleLogout}
              disabled={loading}
              className="rounded-full bg-red-600 px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
            >
              {loading ? "Signing out..." : "Yes, log out"}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={loading}
              className="rounded-full border border-slate-200 bg-white px-5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60"
            >
              Stay signed in
            </button>
          </div>
        </div>
      )}
    </div>
  );
}