"use client";
import { useState } from "react";
import { Reveal } from "@/components/effects/reveal";
import { ExamMockup } from "@/components/landing/exam-mockup";

const FEATURES = [
  { n: "01", title: "Quick-fire or long-form, you decide", text: "Run multiple-choice for fast recall, written questions to test real understanding, or blend both into a single paper.", mock: true },
  { n: "02", title: "Nothing is made up", text: "Each question carries a link back to the page or slide it was pulled from, so you can double-check it against your own notes.", mock: false },
  { n: "03", title: "It feels like the real hall", text: "A live countdown, a question map and the ability to flag items mirror the pressure of the actual exam room.", mock: false },
  { n: "04", title: "Your soft spots surface automatically", text: "IssyExam watches how you score across topics and nudges you toward the areas dragging your average down.", mock: false },
  { n: "05", title: "Mistakes become a study plan", text: "Replay a full paper, mint a brand-new set from the same notes, or drill only the questions you previously got wrong.", mock: false },
];

export function FeatureDeck() {
  const [index, setIndex] = useState(0);
  const go = (dir: number) => setIndex((i) => (i + dir + FEATURES.length) % FEATURES.length);
  const current = FEATURES[index];

  return (
    <section id="features" className="scroll-mt-20 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <Reveal>
          <p className="text-sm font-bold text-brand-indigo">Made for the week before the exam</p>
          <h2 className="display-title mt-3 max-w-2xl text-ink" style={{ fontSize: "clamp(2rem, 5vw, 3.25rem)" }}>
            The whole revision loop, in one place.
          </h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">
            Five pieces that make a practice run feel like the real thing — and turn every wrong answer into a clear next step.
          </p>
        </Reveal>

        <div className="mt-12 grid items-center gap-10 lg:grid-cols-2">
          {/* Stacked deck visual */}
          <Reveal className="relative order-2 lg:order-1">
            <div className="relative mx-auto h-[420px] max-w-md">
              {[2, 1, 0].map((offset) => (
                <div
                  key={offset}
                  className="absolute inset-x-0 rounded-3xl bg-white p-6 shadow-xl ring-1 ring-black/5 transition-all duration-500"
                  style={{
                    top: `${offset * 14}px`,
                    transform: `scale(${1 - offset * 0.04})`,
                    opacity: offset === 0 ? 1 : 0.5,
                    zIndex: 3 - offset,
                  }}
                >
                  {offset === 0 && current.mock && <ExamMockup className="mx-auto shadow-none ring-0" />}
                  {offset === 0 && !current.mock && (
                    <div className="flex h-64 items-center justify-center text-center">
                      <p className="max-w-xs text-lg font-semibold text-ink">{current.title}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Reveal>

          {/* Card content + controls */}
          <Reveal delay={120} className="order-1 lg:order-2">
            <div className="rounded-3xl bg-paper p-8">
              <p className="text-sm font-bold text-brand-indigo">{current.n}</p>
              <h3 className="display-title mt-3 text-ink" style={{ fontSize: "clamp(1.5rem, 3.5vw, 2.25rem)" }}>
                {current.title}
              </h3>
              <p className="mt-4 text-lg leading-relaxed text-slate-600">{current.text}</p>

              <div className="mt-8 flex items-center gap-4">
                <button type="button" onClick={() => go(-1)} aria-label="Previous feature" className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-300 text-ink transition-colors hover:bg-white">
                  ←
                </button>
                <span className="text-sm font-semibold text-ink">
                  {String(index + 1).padStart(2, "0")} <span className="text-slate-400">/ {String(FEATURES.length).padStart(2, "0")}</span>
                </span>
                <button type="button" onClick={() => go(1)} aria-label="Next feature" className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-300 text-ink transition-colors hover:bg-white">
                  →
                </button>
              </div>
              <div className="mt-4 h-1 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full rounded-full bg-brand-indigo transition-all duration-500" style={{ width: `${((index + 1) / FEATURES.length) * 100}%` }} />
              </div>
              <p className="mt-3 text-sm text-slate-500">Use the arrows to see the next one</p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}