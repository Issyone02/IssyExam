// Static preview of a processed material card (matches the reference hero).
export function MaterialMockup({ className = "" }: { className?: string }) {
  return (
    <div
      className={`w-full max-w-xs rounded-3xl bg-white p-5 shadow-2xl ring-1 ring-black/5 ${className}`}
    >
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-indigo-soft text-xs font-bold text-brand-indigo">
          PDF
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-ink">Cell_Biology_Week4.pdf</p>
          <p className="text-xs text-slate-500">42 pages read · 30 questions ready</p>
        </div>
        <span className="shrink-0 rounded-full bg-lime px-2.5 py-1 text-xs font-bold text-ink">
          Ready
        </span>
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full w-full rounded-full bg-brand-indigo" />
      </div>
    </div>
  );
}