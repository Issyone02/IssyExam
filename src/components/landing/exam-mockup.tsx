// A static preview of the IssyExam question screen. Demonstrates the interface;
// it is not a real generated question (that arrives in Phase 3).
export function ExamMockup({ className = "" }: { className?: string }) {
  const options = [
    { letter: "A", text: "Data Link" },
    { letter: "B", text: "Network", selected: true },
    { letter: "C", text: "Transport" },
    { letter: "D", text: "Session" },
  ];
  return (
    <div
      className={`w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl ring-1 ring-black/5 ${className}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-ink">Question 7 of 30</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" strokeLinecap="round" />
          </svg>
          12:45
        </span>
      </div>
      <p className="mt-4 text-lg font-bold leading-snug text-ink">
        In the OSI model, which layer is responsible for routing packets between networks?
      </p>
      <div className="mt-4 space-y-2.5">
        {options.map((o) => (
          <div
            key={o.letter}
            className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium transition-colors ${
              o.selected
                ? "border-brand-indigo bg-brand-indigo-soft text-ink ring-1 ring-brand-indigo"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                o.selected ? "bg-brand-indigo text-white" : "bg-slate-100 text-slate-500"
              }`}
            >
              {o.letter}
            </span>
            {o.text}
          </div>
        ))}
      </div>
      <p className="mt-4 text-center text-[11px] font-medium uppercase tracking-wide text-slate-400">
        Interface preview
      </p>
    </div>
  );
}