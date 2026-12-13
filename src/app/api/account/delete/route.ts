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

  const admin = createAdminClient();

  // 1) Collect stored file paths BEFORE the rows are wiped.
  const { data: docs } = await supabase
    .from("documents")
    .select("storage_path")
    .eq("user_id", user.id);
  const paths = (docs ?? [])
    .map((d: { storage_path?: string | null }) => d.storage_path)
    .filter((p): p is string => Boolean(p));

  if (paths.length > 0) {
    const { error: storageError } = await admin.storage.from("documents").remove(paths);
    if (storageError) {
      console.error("[delete] storage removal failed:", storageError.message);
      // Continue: DB erasure + auth removal are the NDPA-critical parts.
    }
  }

  // 2) Erase application data (no storage touch).
  const { error: cleanError } = await supabase.rpc("delete_own_account");
  if (cleanError) {
    console.error("[delete] cleanup failed:", cleanError.message);
    return NextResponse.json(
      { ok: false, error: "cleanup_failed", message: cleanError.message },
      { status: 500 }
    );
  }

  // 3) Remove the auth user (sessions/identities/tokens).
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