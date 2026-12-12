import type { ReactNode } from "react";
import Link from "next/link";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-white">
      {/* Left Panel: Branding & Quote (Hidden on mobile) */}
      <div className="hidden lg:flex lg:w-1/2 bg-ink relative overflow-hidden flex-col justify-between p-12">
        {/* Background Pattern */}
        <div
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage:
              "radial-gradient(circle at 2px 2px, rgba(217, 249, 157, 0.3) 1px, transparent 0)",
            backgroundSize: "32px 32px",
          }}
        />
        
        {/* Top: Logo */}
        <div className="relative z-10 flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime text-ink">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor">
              <path d="M12 3L1 9l11 6 9-4.91V17h2V9M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82z" />
            </svg>
          </div>
          <span className="text-2xl font-extrabold text-white tracking-tight">
            Issy<span className="text-lime">Exam</span>
          </span>
        </div>

        {/* Center: Quote */}
        <div className="relative z-10 max-w-md">
          <h2 className="text-4xl font-extrabold text-white leading-tight">
            Turn your lecture notes into your next <span className="text-lime">A</span>.
          </h2>
          <p className="mt-4 text-lg text-slate-300">
            Upload your PDFs, slides, or docs. We'll generate timed, source-traceable mock exams
            that mark you like a lecturer would.
          </p>
        </div>

        {/* Bottom: Footer Links */}
        <div className="relative z-10 flex gap-6 text-sm text-slate-400">
          <Link href="/privacy" className="hover:text-lime transition-colors">Privacy</Link>
          <Link href="/terms" className="hover:text-lime transition-colors">Terms</Link>
          <span>© 2026 IssyExam</span>
        </div>
      </div>

      {/* Right Panel: Form */}
      <div className="flex w-full lg:w-1/2 flex-col">
        {/* Mobile Header */}
        <div className="flex lg:hidden items-center justify-between p-6 border-b border-slate-100">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-lime text-ink">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                <path d="M12 3L1 9l11 6 9-4.91V17h2V9M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82z" />
              </svg>
            </div>
            <span className="text-xl font-extrabold text-ink">
              Issy<span className="text-brand-indigo">Exam</span>
            </span>
          </Link>
        </div>

        {/* Form Container */}
        <div className="flex-1 flex items-center justify-center p-6 sm:p-12 overflow-y-auto">
          <div className="w-full max-w-md">
            {children}
          </div>
        </div>

        {/* Desktop Footer Links (if needed, though left panel has them) */}
        <div className="hidden lg:flex justify-center p-6 text-xs text-slate-400">
          Securely powered by Supabase & Google Gemini
        </div>
      </div>
    </div>
  );
}