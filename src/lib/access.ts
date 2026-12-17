import type { SupabaseClient } from "@supabase/supabase-js";

export type ActiveAccess = {
  id: string;
  plan: string | null;
  expires_at: string;
  generations_allowed: number;
  generations_used: number;
  max_courses: number;
};

export type AccessSummary = {
  fullName: string | null;
  role: string;
  freeUsed: number;
  freeLimit: number;
  freeMaxCourses: number;
  // Every pass that has not expired yet, newest first.
  passes: ActiveAccess[];
  // The newest pass. New courses are attached to this one.
  access: ActiveAccess | null;
};

type AccessRow = Omit<ActiveAccess, "plan"> & {
  plans: { name: string } | { name: string }[] | null;
};

function toActive(row: AccessRow): ActiveAccess {
  const plan = (Array.isArray(row.plans) ? row.plans[0]?.name : row.plans?.name) ?? null;
  return {
    id: row.id,
    plan,
    expires_at: row.expires_at,
    generations_allowed: row.generations_allowed,
    generations_used: row.generations_used,
    max_courses: row.max_courses,
  };
}

// One place that answers: who is this student and what can they use right now?
export async function getAccessSummary(
  supabase: SupabaseClient,
  userId: string
): Promise<AccessSummary> {
  // First, check and reset daily limit if needed (server-side Lagos time)
  const { data: dailyUsed } = await supabase.rpc("check_and_reset_daily_limit", { user_id: userId });
  
  const [profileRes, settingsRes, accessRes] = await Promise.all([
    supabase.from("profiles").select("full_name, role, free_tests_used, generations_today").eq("id", userId).single(),
    supabase.from("app_settings").select("key, value").in("key", ["free_tests_limit", "free_max_courses"]),
    supabase
      .from("user_access")
      .select("id, expires_at, generations_allowed, generations_used, max_courses, plans(name)")
      .eq("user_id", userId)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false }),
  ]);

  const settings = new Map<string, number>(
    (settingsRes.data ?? []).map((s: { key: string; value: string }) => [s.key, Number(s.value)])
  );

  const passes = ((accessRes.data ?? []) as AccessRow[]).map(toActive);

  return {
    fullName: profileRes.data?.full_name ?? null,
    role: profileRes.data?.role ?? "student",
    // Use the daily counter (reset by the RPC call above)
    freeUsed: dailyUsed ?? profileRes.data?.generations_today ?? 0,
    freeLimit: settings.get("free_tests_limit") ?? 5,
    freeMaxCourses: settings.get("free_max_courses") ?? 1,
    passes,
    access: passes[0] ?? null,
  };
}
