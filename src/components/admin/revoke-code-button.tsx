"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

export function RevokeCodeButton({ id, code }: { id: string; code: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleRevoke() {
    if (!window.confirm(`Revoke ${code}? It will stop working.`)) return;
    setLoading(true);
    const supabase = createClient();
    await supabase
      .from("access_codes")
      .update({ status: "revoked" })
      .eq("id", id)
      .eq("status", "unused");
    setLoading(false);
    router.refresh();
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={handleRevoke} disabled={loading}>
      {loading ? "Revoking…" : "Revoke"}
    </Button>
  );
}
