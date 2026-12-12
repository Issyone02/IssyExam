// IssyExam brand: a graduation cap (learning) on a lime tile (intelligence).
// Palette: ink #0B0F1A, indigo #4F46E5, lime #D9F99D.
export function LogoMark({ className, onDark = false }: { className?: string; onDark?: boolean }) {
  // Lime tile everywhere (matches the reference); cap is ink on light, white on dark.
  const tile = "#D9F99D";
  const cap = onDark ? "#FFFFFF" : "#0B0F1A";
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="11" fill={tile} />
      <path d="M8 15 20 9.5 32 15 20 20.5 8 15Z" fill={cap} />
      <path
        d="M13.5 19.6v5.1c0 1.8 2.9 3.3 6.5 3.3s6.5-1.5 6.5-3.3v-5.1L20 22.3l-6.5-2.7Z"
        fill={onDark ? "rgba(255,255,255,0.55)" : "rgba(11,15,26,0.45)"}
      />
      <path d="M32 15v8" stroke="#4F46E5" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="32" cy="24.6" r="1.8" fill="#4F46E5" />
    </svg>
  );
}

export function Logo({
  variant = "dark",
  className = "",
}: {
  variant?: "dark" | "light";
  className?: string;
}) {
  const isLight = variant === "light";
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark className="h-9 w-9" onDark={isLight} />
      <span
        className={`text-xl font-extrabold tracking-tight ${
          isLight ? "text-white" : "text-ink"
        }`}
      >
        Issy<span className="text-brand-indigo">Exam</span>
      </span>
    </span>
  );
}