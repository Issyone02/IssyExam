"use client";
import { useState } from "react";

const FAQS = [
  {
    q: "Is IssyExam free?",
    a: "Yes, to start. You get 5 free practice exams. When you want more, buy an access pass for the days or weeks you need, enter the code, and carry on. No subscription.",
  },
  {
    q: "What files can I upload?",
    a: "PDF, Microsoft Word (.docx) and PowerPoint (.pptx). IssyExam reads them page by page or slide by slide. Old .doc and .ppt files aren't supported yet — save them as .docx or .pptx first.",
  },
  {
    q: "Where do the questions come from?",
    a: "From your own material only. IssyExam never pulls from a generic question bank. Every question points back to the exact page or slide it came from, so you can check it yourself.",
  },
  {
    q: "How are theory answers marked?",
    a: "Against a marking rubric built for each question. You get a score, the key points you covered, the ones you missed, and the page to revise. It recognises correct answers in your own words, not just keywords.",
  },
  {
    q: "Can other people see my notes or scores?",
    a: "No. Your materials, exams and results are private to your account. Even administrators cannot read your uploaded files or your answers.",
  },
  {
    q: "Can I practise the same material again?",
    a: "Yes. Generate a fresh set of questions from the same material, retake a test you've already done, or retry just the questions you got wrong.",
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="mx-auto mt-10 max-w-2xl space-y-3">
      {FAQS.map((item, i) => {
        const isOpen = open === i;
        return (
          <div key={item.q} className="overflow-hidden rounded-2xl bg-paper">
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : i)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
            >
              <span className="text-base font-bold text-ink">{item.q}</span>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-ink transition-transform duration-300 ${
                  isOpen ? "rotate-45" : ""
                }`}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                </svg>
              </span>
            </button>
            <div
              className={`grid transition-all duration-300 ease-out ${
                isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
              }`}
            >
              <div className="overflow-hidden">
                <p className="px-5 pb-5 text-sm leading-relaxed text-slate-600">{item.a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}