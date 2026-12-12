import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/brand/logo";
import { MagneticLink } from "@/components/effects/magnetic-link";
import { Reveal } from "@/components/effects/reveal";
import { SmoothScroll } from "@/components/effects/smooth-scroll";
import { Spotlight } from "@/components/effects/spotlight";
import { ExamMockup } from "@/components/landing/exam-mockup";
import { MaterialMockup } from "@/components/landing/material-mockup";
import { TheoryMockup } from "@/components/landing/theory-mockup";
import { Faq } from "@/components/landing/faq";
import { HowItWorks } from "@/components/landing/how-it-works";
import { FeatureDeck } from "@/components/landing/feature-deck";

   export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "IssyExam | Turn your notes into exam practice",
  description:
  "IssyExam turns your own lecture notes, slides and PDFs into timed mock exams, grades your answers and tells you which topics to revise before the real test.",
};

const SUBJECTS = [
  "Medicine", "Law", "Computer Science", "Engineering", "Accounting",
  "Business", "Mathematics", "Sciences", "Education", "Arts",
];

export default async function HomePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-ink px-4 sm:px-6 lg:px-8">
      <SmoothScroll />

      {/* Sticky navigation */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-ink/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" aria-label="IssyExam home"><Logo variant="light" /></Link>
          <nav className="flex items-center gap-1 sm:gap-2">
            <a href="#how" className="hidden rounded-md px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:text-white md:inline-block">How it works</a>
            <a href="#features" className="hidden rounded-md px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:text-white md:inline-block">Features</a>
            <a href="#faq" className="hidden rounded-md px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:text-white md:inline-block">FAQ</a>
            <Link href="/login" className="rounded-md px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:text-white">Log in</Link>
            <Link href="/register" className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-lime">Get started</Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <Spotlight className="text-white" style={{ background: "linear-gradient(180deg, #0B0F1A 0%, #070A14 100%)" }}>
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 sm:pb-28 sm:pt-20 lg:grid-cols-2">
          <div className="min-w-0">
            <Reveal>
              <span className="inline-block rounded-full bg-lime/15 px-3 py-1 text-sm font-semibold text-lime ring-1 ring-lime/30">
                Built for Nigerian students · any course, any level
              </span>
            </Reveal>
            <Reveal delay={100}>
              <h1 className="display-title mt-6 text-white">
                Your lecture notes, turned into a <span className="text-brand-indigo" style={{ color: "#818CF8" }}>timed mock exam.</span>
              </h1>
            </Reveal>
            <Reveal delay={200}>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">
                Drop in your handouts, slides or textbook chapter. IssyExam pulls questions straight from them, runs you through a timed paper, grades it, and points you to exactly what to reread.
              </p>
            </Reveal>
            <Reveal delay={300}>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <MagneticLink href="/register" wrapperClassName="block sm:inline-block" className="block rounded-full bg-brand-indigo px-7 py-4 text-center text-base font-semibold text-white shadow-lg shadow-brand-indigo/30 transition-colors hover:bg-indigo-500 sm:w-auto">
                  Start free with 5 practice exams
                </MagneticLink>
                <MagneticLink href="#how" wrapperClassName="block sm:inline-block" className="block rounded-full border border-white/25 px-7 py-4 text-center text-base font-semibold text-white transition-colors hover:bg-white/10 sm:w-auto">
                  See how it works
                </MagneticLink>
              </div>
              <p className="mt-4 text-sm text-slate-400">No card needed to start.</p>
            </Reveal>
          </div>
          <Reveal delay={250} className="relative min-w-0">
            <div className="relative mx-auto w-full max-w-sm overflow-hidden">
              <MaterialMockup className="absolute -left-4 -top-10 hidden rotate-[-6deg] sm:block" />
              <ExamMockup className="relative z-10" />
            </div>
          </Reveal>
        </div>
      </Spotlight>

      {/* Subject marquee */}
      <div className="w-full overflow-hidden border-y border-slate-200 bg-white py-4 sm:py-5">
        <div className="marquee-track flex w-max items-center gap-6 sm:gap-10">
          {[...SUBJECTS, ...SUBJECTS].map((s, i) => (
            <span key={i} className="flex shrink-0 items-center gap-6 text-sm font-bold text-slate-400 sm:gap-10 sm:text-lg">
              {s}
              <span className="text-brand-indigo">✦</span>
            </span>
          ))}
        </div>
      </div>

      {/* How it works — dark dot-grid carousel */}
      <HowItWorks />

      {/* Features — stacked deck */}
      <FeatureDeck />

      {/* Theory marking — full lime section */}
      <section className="bg-lime-bg">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
          <Reveal>
            <p className="text-sm font-bold uppercase tracking-wide text-lime-deep" style={{ color: "#4d7c0f" }}>Written answers, graded fairly</p>
            <h2 className="display-title mt-4 text-ink" style={{ fontSize: "clamp(2rem, 5vw, 3.25rem)" }}>
              Type your answer. Get scored the way a marker would.
            </h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-ink/70">
              IssyExam weighs your response against a rubric built from your notes, hands you a mark, and lists the key ideas you left out — in your own words, not just keyword matching.
            </p>
          </Reveal>
          <Reveal delay={150} className="flex justify-center lg:justify-end">
            <TheoryMockup />
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <Reveal>
            <p className="text-sm font-bold text-brand-indigo">Questions</p>
            <h2 className="display-title mt-3 text-ink" style={{ fontSize: "clamp(2rem, 5vw, 3.25rem)" }}>Good to know.</h2>
          </Reveal>
          <Faq />
        </div>
      </section>

      {/* Final CTA — floating dark card with lime glow */}
      <section className="bg-white px-4 pb-24 sm:px-6">
        <Reveal className="mx-auto max-w-4xl">
          <div className="dot-grid relative overflow-hidden rounded-[2rem] bg-ink px-6 py-16 text-center sm:px-12">
            <h2 className="display-title mx-auto max-w-2xl text-white" style={{ fontSize: "clamp(2rem, 5vw, 3.5rem)" }}>
              Your next exam is already in your notes.
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-lg text-slate-300">
              Create a free account, upload one PDF and take your first practice test tonight.
            </p>
            <div className="mt-9 flex justify-center">
              <MagneticLink href="/register" className="lime-glow inline-block rounded-full bg-lime px-8 py-4 text-base font-bold text-ink transition-transform hover:scale-[1.03]">
                Get started free →
              </MagneticLink>
            </div>
          </div>
        </Reveal>
      </section>

            {/* Footer */}
      <footer className="dot-grid bg-ink text-slate-400">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
          
          {/* Zone 1: Brand & Tagline */}
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <Logo variant="light" />
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-500">
                Your notes, rehearsed until exam day feels familiar.
              </p>
            </div>
            
            {/* Zone 2: Navigation Links */}
            <nav className="flex flex-wrap gap-x-8 gap-y-3 text-sm font-medium">
              <a href="#how" className="transition-colors hover:text-lime">How it works</a>
              <a href="#features" className="transition-colors hover:text-lime">Features</a>
              <a href="#faq" className="transition-colors hover:text-lime">FAQ</a>
              <Link href="/login" className="transition-colors hover:text-lime">Log in</Link>
            </nav>
          </div>

          {/* Zone 3: Legal & Copyright */}
          <div className="mt-12 flex flex-col-reverse items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-slate-600 sm:flex-row">
            <span>© {new Date().getFullYear()} IssyExam. All rights reserved.</span>
            <div className="flex gap-6">
              <Link href="/privacy" className="transition-colors hover:text-slate-400">Privacy Policy</Link>
              <Link href="/terms" className="transition-colors hover:text-slate-400">Terms of Service</Link>
            </div>
          </div>
          
        </div>
      </footer>
    </div>
  );
}