import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAccessSummary } from "@/lib/access";
import { daysLeft } from "@/lib/format";
import { AccessStatusCard } from "@/components/app/access-status-card";
import { RedeemForm } from "@/components/app/redeem-form";
import { Reveal } from "@/components/effects/reveal";
import { Spotlight } from "@/components/effects/spotlight";

   export const dynamic = "force-dynamic";

function Spark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
      <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" />
    </svg>
  );
}

export default async function AccessPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const summary = await getAccessSummary(supabase, user.id);
  const pass = summary.passes[0] ?? null;
  const left = pass
    ? pass.generations_allowed - pass.generations_used
    : Math.max(0, summary.freeLimit - summary.freeUsed);
  const stats = pass
    ? [
        { label: "Generations left", value: String(left) },
        { label: "Days left", value: String(daysLeft(pass.expires_at)) },
        { label: "Active passes", value: String(summary.passes.length) },
      ]
    : [
        { label: "Free exams left", value: String(left) },
        { label: "Free limit", value: String(summary.freeLimit) },
        { label: "Active passes", value: "0" },
      ];

  return (
    <div className="space-y-6">
      <Reveal>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Access</h1>
        <p className="mt-1 text-slate-600">
          See what you can use right now, and redeem a code when you need more.
        </p>
      </Reveal>

      <Spotlight className="dot-grid rounded-3xl bg-ink" color="rgba(217,249,157,0.14)">
        <div className="flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-lime">
              <Spark /> Your access
            </p>
            <p className="mt-2 text-3xl font-extrabold tracking-tight text-white">
              {pass ? `${pass.plan ?? "Your"} pass` : "Free trial"}
            </p>
            <div className="mt-5 flex flex-wrap gap-8">
              {stats.map((s) => (
                <div key={s.label}>
                  <p className="text-2xl font-extrabold text-lime">{s.value}</p>
                  <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                    {s.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <a
            href="#redeem"
            className="rounded-full bg-lime px-6 py-3 text-center text-sm font-bold text-ink transition-transform hover:scale-[1.02] lg:shrink-0"
          >
            Redeem a code
          </a>
        </div>
      </Spotlight>

      <div className="grid gap-4 lg:grid-cols-2">
        <Reveal delay={80}>
          <AccessStatusCard summary={summary} />
        </Reveal>
        <div id="redeem" className="scroll-mt-24">
          <Reveal delay={160}>
            <RedeemForm />
          </Reveal>
        </div>
      </div>
    </div>
  );
}