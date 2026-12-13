import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "not_authenticated" }, { status: 401 });
  }

  // 1) Erase application + storage data.
  const { error: cleanError } = await supabase.rpc("delete_own_account");
  if (cleanError) {
    console.error("[delete] cleanup failed:", cleanError.message);
    return NextResponse.json(
      { ok: false, error: "cleanup_failed", message: cleanError.message },
      { status: 500 }
    );
  }

  // 2) Remove the auth user (handles sessions/identities/refresh tokens).
  const admin = createAdminClient();
  const { error: delError } = await admin.auth.admin.deleteUser(user.id);
  if (delError) {
    console.error("[delete] auth removal failed:", delError.message);
    return NextResponse.json(
      { ok: false, error: "auth_delete_failed", message: delError.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}