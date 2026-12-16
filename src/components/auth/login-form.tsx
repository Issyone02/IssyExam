"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Label } from "@/components/ui/label";

function friendlyError(message: string) {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Incorrect email or password.";
  if (m.includes("email not confirmed"))
    return "Please verify your email first. Check your inbox and spam folder for the verification link.";
  if (m.includes("rate limit")) return "Too many attempts. Please wait a few minutes and try again.";
  return message;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next") ?? "/dashboard";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard";
  const linkInvalid = searchParams.get("error") === "link_invalid";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [emailNotConfirmed, setEmailNotConfirmed] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  async function handleResend() {
    if (!email.trim() || resending || resendCooldown > 0) return;
    setResending(true);
    setResendMsg(null);
    const supabase = createClient();
    const { error } = await supabase.auth.resend({ type: "signup", email: email.trim() });
    setResending(false);
    if (error) {
      setResendMsg(error.message);
    } else {
      setResendMsg(`A new verification link has been sent to ${email.trim()}.`);
      setResendCooldown(30);
    }
  }

    // Safety net: if this form is restored from the router cache with a stale
  // busy flag (e.g. after signing out), clear it so the button never sticks.
  useEffect(() => {
    setLoading(false);
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (signInError) {
      const msg = signInError.message.toLowerCase();
      setEmailNotConfirmed(msg.includes("email not confirmed"));
      setError(friendlyError(signInError.message));
      setLoading(false);
      return;
    }
    setEmailNotConfirmed(false);
    // Clear the busy state before navigating, so a cached copy of this page
    // can never reappear stuck on "Logging in...".
    setLoading(false);
    router.push(next);
    router.refresh();
  }

  return (
    <div>
      {linkInvalid && (
        <p role="alert" className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          That link is invalid or has expired. Please request a new one.
        </p>
      )}
      <h2 className="text-3xl font-extrabold tracking-tight text-ink">Welcome back</h2>
      <p className="mt-2 text-slate-600">Pick up where you stopped.</p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <div className="space-y-2">
          <Label htmlFor="email">Email address</Label>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m3 7 9 6 9-6" />
              </svg>
            </span>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@school.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-base text-ink outline-none transition-colors placeholder:text-slate-400 focus:border-brand-indigo focus:ring-2 focus:ring-brand-indigo/30"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="4" y="10" width="16" height="10" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
              </svg>
            </span>
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-12 text-base text-ink outline-none transition-colors placeholder:text-slate-400 focus:border-brand-indigo focus:ring-2 focus:ring-brand-indigo/30"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-600"
            >
              {showPassword ? (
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
          </div>
        </div>

        {error && (
          <div className="space-y-2">
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
            {emailNotConfirmed && (
              <>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending || resendCooldown > 0 || !email.trim()}
                  className="w-full rounded-full border border-brand-indigo bg-white px-4 py-2 text-sm font-semibold text-brand-indigo transition-colors hover:bg-brand-indigo/5 disabled:opacity-60"
                >
                  {resending
                    ? "Sending…"
                    : resendCooldown > 0
                      ? `Resend available in ${resendCooldown}s`
                      : "Resend verification email"}
                </button>
                {resendMsg && (
                  <p
                    role="status"
                    className={`rounded-xl p-3 text-sm ${
                      resendMsg.startsWith("A new")
                        ? "bg-lime/20 text-lime-deep"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    {resendMsg}
                  </p>
                )}
              </>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-indigo text-base font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-60"
        >
          {loading && (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
          )}
          {loading ? "Logging in..." : "Log in"}
        </button>
      </form>

      <div className="mt-6 flex items-center justify-between text-sm">
        <Link href="/forgot-password" className="font-medium text-brand-indigo hover:underline">
          Forgot password?
        </Link>
        <Link href="/register" className="font-medium text-brand-indigo hover:underline">
          Create an account
        </Link>
      </div>
    </div>
  );
}