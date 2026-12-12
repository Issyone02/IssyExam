"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function DeleteCourseButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleDelete() {
    if (
      !window.confirm(
        `Delete ${name}? Its uploaded materials will be deleted too. This cannot be undone.`
      )
    ) {
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { data: docs } = await supabase
      .from("documents")
      .select("storage_path")
      .eq("course_id", id);
    const paths = (docs ?? []).map((d: { storage_path: string }) => d.storage_path);
    if (paths.length > 0) await supabase.storage.from("documents").remove(paths);
    await supabase.from("courses").delete().eq("id", id);
    setLoading(false);
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleDelete}
      disabled={loading}
      className="shrink-0 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-60"
    >
      {loading ? "Deleting..." : "Delete"}
    </button>
  );
}