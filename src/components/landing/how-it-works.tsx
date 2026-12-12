"use client";
import { useRef, useState } from "react";
import { Reveal } from "@/components/effects/reveal";

const STEPS = [
  { n: "01", title: "Bring your notes", text: "Upload the handouts, slides or chapters you'll actually be tested on — PDF, Word or PowerPoint." },
  { n: "02", title: "Shape the paper", text: "Choose a quick check or a full timed exam, pick objective, theory or a mix, and set the length." },
  { n: "03", title: "Sit the mock", text: "Answer under a real countdown on a clean exam screen. Mark tricky ones and return to them later." },
  { n: "04", title: "See what to fix", text: "Get your score, the correct answers, and a link to the exact page each question came from." },
];

export function HowItWorks() {
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  function onScroll() {
    const el = scroller.current;
    if (!el) return;
    const index = Math.round(el.scrollLeft / (el.firstElementChild as HTMLElement)?.offsetWidth || 0);
    setActive(Math.min(STEPS.length - 1, Math.max(0, index)));
  }

  return (
    <section id="how" className="dot-grid scroll-mt-20 bg-ink">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <Reveal>
          <h2 className="display-title max-w-2xl text-white" style={{ fontSize: "clamp(2rem, 5vw, 3.25rem)" }}>
            From a quiet library desk to a full mock paper, fast.
          </h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-400">
            You don't write a single question yourself, and nothing comes from a random question bank. Every item is drawn from the material you actually have to study.
          </p>
        </Reveal>

        <div
          ref={scroller}
          onScroll={onScroll}
          className="snap-x-mandatory mt-12 flex gap-5 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-4"
        >
          {STEPS.map((step, i) => (
            <div
              key={step.n}
              className="snap-center-child w-[78%] shrink-0 rounded-3xl bg-ink-soft p-6 ring-1 ring-white/10 sm:w-auto"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-lime text-sm font-extrabold text-ink">
                {step.n}
              </span>
              <h3 className="mt-5 text-xl font-bold text-white">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{step.text}</p>
            </div>
          ))}
        </div>

        {/* Active-pill dot indicator (mobile carousel) */}
        <div className="mt-8 flex justify-center gap-2 sm:hidden">
          {STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-2 rounded-full transition-all duration-300 ${
                active === i ? "w-6 bg-lime" : "w-2 bg-white/25"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}