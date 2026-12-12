import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { GenerateCodesForm } from "@/components/admin/generate-codes-form";
import { CopyButton } from "@/components/admin/copy-button";
import { RevokeCodeButton } from "@/components/admin/revoke-code-button";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

const STATUSES = ["unused", "redeemed", "revoked"] as const;

const TONES: Record<string, string> = {
  unused: "bg-emerald-100 text-emerald-800",
  redeemed: "bg-slate-100 text-slate-700",
  revoked: "bg-red-100 text-red-700",
};

type CodeRow = {
  id: string;
  code: string;
  status: string;
  batch_label: string | null;
  created_at: string;
  redeemed_at: string | null;
  redeemed_by: string | null;
  plans: { name: string } | { name: string }[] | null;
};

export default async function AdminCodesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const filter = STATUSES.find((s) => s === status);

  const supabase = await createClient();

  let listQuery = supabase
    .from("access_codes")
    .select("id, code, status, batch_label, created_at, redeemed_at, redeemed_by, plans(name)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (filter) listQuery = listQuery.eq("status", filter);

  const [plansRes, listRes, ...countRes] = await Promise.all([
    supabase
      .from("plans")
      .select("id, name, duration_days, max_generations")
      .eq("is_active", true)
      .order("duration_days"),
    listQuery,
    ...STATUSES.map((s) =>
      supabase.from("access_codes").select("id", { count: "exact", head: true }).eq("status", s)
    ),
  ]);

  const rows = (listRes.data ?? []) as CodeRow[];

  // Look up who redeemed each code
  const redeemerIds = [...new Set(rows.map((r) => r.redeemed_by).filter((id): id is string => !!id))];
  const emails = new Map<string, string>();
  if (redeemerIds.length > 0) {
    const { data: people } = await supabase.from("profiles").select("id, email").in("id", redeemerIds);
    (people ?? []).forEach((p: { id: string; email: string | null }) => {
      if (p.email) emails.set(p.id, p.email);
    });
  }

  const counts = Object.fromEntries(STATUSES.map((s, i) => [s, countRes[i]?.count ?? 0]));

  const tabs = [
    { label: "All", href: "/admin/codes", active: !filter },
    ...STATUSES.map((s) => ({
      label: `${s[0].toUpperCase()}${s.slice(1)} (${counts[s]})`,
      href: `/admin/codes?status=${s}`,
      active: filter === s,
    })),
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0B1F4B] sm:text-3xl">
          Access codes
        </h1>
        <p className="mt-1 text-slate-600">Create codes, send them to students, and track their use.</p>
      </div>

      <GenerateCodesForm plans={plansRes.data ?? []} />

      <section className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                tab.active
                  ? "bg-[#0B1F4B] text-white"
                  : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>

        {rows.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-sm text-slate-600">
              No codes here yet. Generate some above.
            </CardContent>
          </Card>
        ) : (
          <ul className="space-y-3">
            {rows.map((row) => {
              const plan = Array.isArray(row.plans) ? row.plans[0]?.name : row.plans?.name;
              return (
                <li
                  key={row.id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="font-mono text-sm font-semibold text-[#0B1F4B]">{row.code}</p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className={`rounded-full px-2 py-0.5 font-medium ${TONES[row.status] ?? ""}`}>
                        {row.status}
                      </span>
                      <span>{plan ?? "Plan"}</span>
                      <span>Created {formatDate(row.created_at)}</span>
                      {row.batch_label && <span>Note: {row.batch_label}</span>}
                    </div>
                    {row.status === "redeemed" && row.redeemed_at && (
                      <p className="text-xs text-slate-500">
                        Redeemed {formatDate(row.redeemed_at)}
                        {row.redeemed_by && emails.get(row.redeemed_by)
                          ? ` by ${emails.get(row.redeemed_by)}`
                          : ""}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <CopyButton text={row.code} />
                    {row.status === "unused" && <RevokeCodeButton id={row.id} code={row.code} />}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
