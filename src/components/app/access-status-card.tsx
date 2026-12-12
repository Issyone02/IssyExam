import Link from "next/link";
import type { AccessSummary, ActiveAccess } from "@/lib/access";
import { daysLeft, formatDate } from "@/lib/format";
import { TiltCard } from "@/components/effects/tilt-card";

function PassCard({ access }: { access: ActiveAccess }) {
  const left = access.generations_allowed - access.generations_used;
  const percent = Math.min(100, Math.round((left / access.generations_allowed) * 100));
  const days = daysLeft(access.expires_at);
  return (
    <TiltCard className="rounded-3xl bg-white ring-1 ring-black/5">
      <div className="p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-bold text-ink">
            {access.plan ? `${access.plan} pass is active` : "Your pass is active"}
          </h2>
          <span className="rounded-full bg-lime px-2.5 py-0.5 text-xs font-semibold text-ink">
            {days} {days === 1 ? "day" : "days"} left
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-500">Ends on {formatDate(access.expires_at)}</p>
        <p className="mt-4 text-sm font-semibold text-ink">
          {left} of {access.generations_allowed} exam generations left
        </p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-lime-deep" style={{ width: `${percent}%` }} />
        </div>
      </div>
    </TiltCard>
  );
}

export function AccessStatusCard({
  summary,
  showRedeemLink = false,
}: {
  summary: AccessSummary;
  showRedeemLink?: boolean;
}) {
  const { passes, freeUsed, freeLimit } = summary;
  if (passes.length > 0) {
    return (
      <div className="space-y-4">
        {passes.map((pass) => (
          <PassCard key={pass.id} access={pass} />
        ))}
      </div>
    );
  }
  const remaining = Math.max(0, freeLimit - freeUsed);
  const percent = freeLimit > 0 ? Math.round((remaining / freeLimit) * 100) : 0;
  return (
    <TiltCard className="rounded-3xl bg-white ring-1 ring-black/5">
      <div className="p-6">
        <h2 className="text-lg font-bold text-ink">
          {remaining > 0 ? "Free trial" : "Free trial finished"}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {remaining > 0
            ? `${remaining} of ${freeLimit} free practice exams left`
            : "You have used all your free practice exams. Redeem an access code to keep practising."}
        </p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full ${remaining > 0 ? "bg-lime-deep" : "bg-amber-400"}`}
            style={{ width: `${percent}%` }}
          />
        </div>
        {showRedeemLink && (
          <Link
            href="/access"
            className="mt-4 inline-block rounded-full bg-brand-indigo px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500"
          >
            Redeem an access code
          </Link>
        )}
      </div>
    </TiltCard>
  );
}