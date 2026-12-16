"use client";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

const FIELD =
  "h-11 w-full rounded-2xl border border-slate-200 bg-white pl-4 pr-12 text-sm text-ink outline-none transition-colors placeholder:text-slate-400 focus:border-brand-indigo focus:ring-2 focus:ring-brand-indigo/30";

function EyeToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={shown ? "Hide password" : "Show password"}
      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-600"
    >
      {shown ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a2.5 2.5 0 0 0 3.5 3.5" />
          <path d="M6.7 6.9C4.6 8.3 3 10.4 2 12c1.8 3.2 5.4 6.5 10 6.5 1.6 0 3.1-.4 4.4-1M20.5 15c.6-.9 1.1-1.9 1.5-3-1.8-3.2-5.4-6.5-10-6.5-.5 0-1 0-1.5.1" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M2 12c1.8-3.2 5.4-6.5 10-6.5S20.2 8.8 22 12c-1.8 3.2-5.4 6.5-10 6.5S3.8 15.2 2 12Z" />
          <circle cx="12" cy="12" r="2.5" />
        </svg>
      )}
    </button>
  );
}

function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  minLength,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  minLength?: number;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-xs font-semibold text-slate-600">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          required
          minLength={minLength}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={FIELD}
        />
        <EyeToggle shown={shown} onToggle={() => setShown((s) => !s)} />
      </div>
    </div>
  );
}

export function PasswordForm({ email }: { email: string }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    if (next.length < 8) {
      setMessage({ ok: false, text: "New password must be at least 8 characters." });
      return;
    }
    if (next !== confirm) {
      setMessage({ ok: false, text: "The new passwords do not match." });
      return;
    }
    setBusy(true);
    const supabase = createClient();
    const { error: reAuthError } = await supabase.auth.signInWithPassword({
      email,
      password: current,
    });
    if (reAuthError) {
      setBusy(false);
      setMessage({ ok: false, text: "Your current password is incorrect." });
      return;
    }
    const { error: updateError } = await supabase.auth.updateUser({ password: next });
    setBusy(false);
    if (updateError) {
      setMessage({ ok: false, text: updateError.message });
      return;
    }
    setCurrent("");
    setNext("");
    setConfirm("");
    setMessage({ ok: true, text: "Password changed. Other devices have been signed out." });
  }

  return (
    <div className="h-full rounded-3xl bg-white p-6 ring-1 ring-black/5">
      <h2 className="text-lg font-bold text-ink">Change password</h2>
      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <PasswordInput
          id="current-password"
          label="Current password"
          value={current}
          onChange={setCurrent}
          autoComplete="current-password"
        />
        <PasswordInput
          id="new-password"
          label="New password"
          value={next}
          onChange={setNext}
          autoComplete="new-password"
          minLength={8}
        />
        <PasswordInput
          id="confirm-password"
          label="Confirm new password"
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex rounded-full border border-slate-200 bg-white px-6 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60"
        >
          {busy && (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          )}
          {busy ? "Updating..." : "Set password"}
        </button>
      </form>
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`mt-3 rounded-2xl p-3 text-sm ${
            message.ok ? "bg-lime-bg text-ink" : "bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}