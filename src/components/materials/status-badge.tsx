const TONES: Record<string, string> = {
  uploaded: "bg-slate-100 text-slate-600",
  processing: "bg-brand-indigo-soft text-brand-indigo",
  ready: "bg-lime text-ink",
  failed: "bg-red-100 text-red-700",
};
const LABELS: Record<string, string> = {
  uploaded: "Waiting",
  processing: "Processing",
  ready: "Ready",
  failed: "Failed",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[status] ?? TONES.uploaded}`}>
      {LABELS[status] ?? status}
    </span>
  );
}