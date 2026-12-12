import Link from "next/link";

export type HeroState = {
  eyebrow: string;
  title: string;
  body: string;
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
};

export function DashboardHero({ state }: { state: HeroState }) {
  return (
    <div className="dot-grid relative h-full overflow-hidden rounded-3xl bg-ink p-6 sm:p-8">
      <p className="flex items-center gap-2 text-sm font-semibold text-lime">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
          <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" />
        </svg>
        {state.eyebrow}
      </p>
      <h2 className="mt-3 truncate text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
        {state.title}
      </h2>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">{state.body}</p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Link
          href={state.primary.href}
          className="rounded-full bg-lime px-6 py-3 text-center text-sm font-bold text-ink transition-transform hover:scale-[1.02]"
        >
          {state.primary.label}
        </Link>
        <Link
          href={state.secondary.href}
          className="rounded-full bg-white/10 px-6 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-white/15"
        >
          {state.secondary.label}
        </Link>
      </div>
    </div>
  );
}