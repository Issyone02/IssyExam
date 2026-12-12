import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAccessSummary } from "@/lib/access";
import { formatDate } from "@/lib/format";
import { ProfileForm } from "@/components/account/profile-form";
import { PasswordForm } from "@/components/account/password-form";
import { DeleteAccountCard } from "@/components/account/delete-account-card";
import { Reveal } from "@/components/effects/reveal";
import { SessionCard } from "@/components/account/session-card";

export const dynamic = "force-dynamic";

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "S"
  );
}

export default async function AccountPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [profileRes, summary] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, field_of_study, institution, academic_level, created_at")
      .eq("id", user.id)
      .single(),
    getAccessSummary(supabase, user.id),
  ]);
  const profile = profileRes.data;
  const email = user.email ?? "";
  const displayName = profile?.full_name ?? email;
  const pass = summary.passes[0] ?? null;
  const freeLeft = Math.max(0, summary.freeLimit - summary.freeUsed);

  return (
    <div className="space-y-6">
      <Reveal>
        <div className="dot-grid flex flex-wrap items-center gap-4 rounded-3xl bg-ink p-6 sm:p-8">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-indigo text-xl font-extrabold text-white">
            {initials(displayName)}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-extrabold tracking-tight text-white">
              {displayName}
            </h1>
            <p className="truncate text-sm text-slate-300">{email}</p>
            <p className="mt-1 text-xs text-slate-400">
              Member since {profile?.created_at ? formatDate(profile.created_at) : "today"}
            </p>
          </div>
        </div>
      </Reveal>

      <Reveal delay={40}>
        <SessionCard email={email} />
      </Reveal>

      <div className="grid gap-4 lg:grid-cols-2">
        <Reveal delay={60}>
          <ProfileForm
            userId={user.id}
            profile={{
              full_name: profile?.full_name ?? null,
              field_of_study: profile?.field_of_study ?? null,
              institution: profile?.institution ?? null,
              academic_level: profile?.academic_level ?? null,
            }}
          />
        </Reveal>
        <Reveal delay={120}>
          <PasswordForm email={email} />
        </Reveal>
      </div>

      <Reveal delay={160}>
        <div className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
          <h2 className="text-lg font-bold text-ink">Your usage</h2>
          <p className="mt-1 text-sm text-slate-600">
            {pass
              ? `${pass.plan ?? "Your"} pass — ${pass.generations_allowed - pass.generations_used} of ${pass.generations_allowed} generations left, ends ${formatDate(pass.expires_at)}.`
              : `Free trial — ${freeLeft} of ${summary.freeLimit} practice exams left.`}
          </p>
          <Link
            href="/access"
            className="mt-3 inline-block rounded-full bg-brand-indigo px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-500"
          >
            Manage access
          </Link>
        </div>
      </Reveal>

      <Reveal delay={200}>
        <DeleteAccountCard email={email} />
      </Reveal>
    </div>
  );
}