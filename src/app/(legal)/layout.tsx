import type { ReactNode } from "react";
import Link from "next/link";
import { Reveal } from "@/components/effects/reveal";

export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-ink text-slate-300">
      {/* Top Nav */}
      <header className="sticky top-0 z-40 border-b border-white/5 bg-ink/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-lime text-ink transition-transform group-hover:scale-110">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                <path d="M12 3L1 9l11 6 9-4.91V17h2V9M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82z" />
              </svg>
            </div>
            <span className="text-xl font-extrabold tracking-tight text-white">
              Issy<span className="text-lime">Exam</span>
            </span>
          </Link>
          
          <nav className="hidden sm:flex gap-6 text-sm font-medium">
            <Link href="/privacy" className="hover:text-lime transition-colors">Privacy</Link>
            <Link href="/terms" className="hover:text-lime transition-colors">Terms</Link>
            <Link href="/login" className="rounded-full bg-white/10 px-4 py-2 hover:bg-white/20 transition-colors">Log in</Link>
          </nav>
        </div>
      </header>

      {/* Main Content with Dot Grid */}
      <main className="dot-grid relative min-h-[60vh] px-6 py-12 sm:py-20">
        <div className="mx-auto max-w-3xl">
          <Reveal>{children}</Reveal>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 bg-ink py-8 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-6xl px-6 flex flex-col sm:flex-row justify-between items-center gap-4">
          <span>© {new Date().getFullYear()} IssyExam. All rights reserved.</span>
          <div className="flex gap-6">
            <Link href="/privacy" className="hover:text-lime transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-lime transition-colors">Terms of Service</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}