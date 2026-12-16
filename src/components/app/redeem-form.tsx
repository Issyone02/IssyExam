"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Label } from "@/components/ui/label";
import { Hint } from "@/components/ui/hint";

type Mode = "extend" | "new" | null;
type Message = { type: "error" | "success"; text: string };

const REASONS: Record<string, string> = {
  invalid_code: "That code is not valid, or it has already been used. Check it and try again.",
  account_suspended: "Your account is suspended. Please contact support.",
  not_authenticated: "Please log in again and retry.",
};

export function RedeemForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [needsChoice, setNeedsChoice] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  async function redeem(mode: Mode) {
    setLoading(true);
    setMessage(null);
    const supabase = createClient();
    const { data, error } = await supabase.rpc("redeem_access_code", {
      p_code: code.trim(),
      p_mode: mode,
    });
    setLoading(false);
    if (error) {
      setMessage({ type: "error", text: "Something went wrong. Please try again." });
      return;
    }
    const result = data as { ok: boolean; reason?: string } | null;
    if (result?.ok) {
      setNeedsChoice(false);
      setCode("");
      setMessage({
        type: "success",
        text:
          mode === "new"
            ? "Done. Your new pass has started. Add your new course on the Courses page."
            : "Code accepted. Your access is active.",
      });
      router.refresh();
      return;
    }
    if (result?.reason === "choice_required") {
      setNeedsChoice(true);
      return;
    }
    setMessage({
      type: "error",
      text: REASONS[result?.reason ?? ""] ?? "That code could not be redeemed.",
    });
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void redeem(null);
  }

  return (
    <div className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
      <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
        Redeem an access code
        <Hint text="You receive a code after paying your campus rep or our WhatsApp line. One code = one pass, usable once." />
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        Enter the code you received after paying. Your access starts as soon as you redeem it.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-3">
        <div className="space-y-2">
          <Label htmlFor="code" className="text-sm font-semibold text-ink">
            Access code
          </Label>
          <input
            id="code"
            placeholder="LRN-XXXX-XXXX-XXXX"
            autoComplete="off"
            className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 font-mono text-sm uppercase text-ink outline-none transition-colors placeholder:text-slate-400 focus:border-brand-indigo focus:ring-2 focus:ring-brand-indigo/30"
            value={code}
            disabled={loading || needsChoice}
            onChange={(e) => setCode(e.target.value)}
          />
        </div>
        {!needsChoice && (
          <button
            type="submit"
            disabled={loading || code.trim().length < 6}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-indigo text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-60"
          >
            {loading && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            )}
            {loading ? "Checking..." : "Redeem code"}
          </button>
        )}
      </form>

      {needsChoice && (
        <div className="mt-4 space-y-3 rounded-2xl bg-brand-indigo-soft p-4">
          <p className="text-sm font-semibold text-ink">
            You still have an active pass. What would you like to do?
          </p>
          <button
            type="button"
            onClick={() => redeem("extend")}
            disabled={loading}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand-indigo text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-60"
          >
            {loading && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            )}
            Continue with my current courses
          </button>
          <p className="text-xs text-slate-600">Adds the new time and exams to your current pass.</p>
          <button
            type="button"
            onClick={() => redeem("new")}
            disabled={loading}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-slate-300 bg-white text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60"
          >
            {loading && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            )}
            Start a new course
          </button>
          <p className="text-xs text-slate-600">
            Starts a fresh pass. Your current courses stay usable until they expire.
          </p>
          <button
            type="button"
            onClick={() => setNeedsChoice(false)}
            className="text-sm text-slate-600 underline"
          >
            Cancel
          </button>
        </div>
      )}

      {message && (
        <p
          role={message.type === "error" ? "alert" : "status"}
          className={`mt-4 rounded-2xl p-3 text-sm ${
            message.type === "error" ? "bg-red-50 text-red-700" : "bg-lime-bg text-ink"
          }`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}