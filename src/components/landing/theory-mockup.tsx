// Static preview of theory marking feedback, including the source-page reference
// that IssyExam already stores per question.
export function TheoryMockup({ className = "" }: { className?: string }) {
  return (
    <div
      className={`w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl ring-1 ring-black/5 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <p className="text-lg font-bold leading-snug text-ink">
          Briefly describe how a CPU fetches and executes an instruction.
        </p>
        <span className="shrink-0 rounded-2xl bg-ink px-3 py-2 text-lg font-extrabold text-lime">
          7/10
        </span>
      </div>
      <ul className="mt-5 space-y-3 text-sm">
        <li className="flex gap-2.5 text-ink">
          <Check /> Fetches the instruction from memory using the program counter
        </li>
        <li className="flex gap-2.5 text-ink">
          <Check /> Decodes it, then runs it in the ALU
        </li>
        <li className="flex gap-2.5 text-ink">
          <Missed /> Missed: the result is written back and the counter increments
        </li>
      </ul>
      <div className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-500">
        Revise page 12 of CSC_308_Architecture.pdf
      </div>
    </div>
  );
}

function Check() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="mt-0.5 h-4 w-4 shrink-0 text-lime-deep"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
    >
      <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Missed() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="mt-0.5 h-4 w-4 shrink-0 text-amber-500"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v5M12 16h.01" strokeLinecap="round" />
    </svg>
  );
}