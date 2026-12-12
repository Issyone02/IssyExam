"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Label } from "@/components/ui/label";

function friendly(message: string) {
  if (message.includes("course_limit_reached"))
    return "You have reached the course limit for your current plan. Redeem a code to add more.";
  if (message.includes("access_not_active"))
    return "Your pass has ended. Redeem a new code to continue.";
  return "Could not add the course. Please try again.";
}

export function CreateCourseForm({
  accessId,
  atLimit,
}: {
  accessId: string | null;
  atLimit: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = createClient();
    const { error: rpcError } = await supabase.rpc("create_course", {
      p_name: name.trim(),
      p_access_id: accessId,
    });
    setLoading(false);
    if (rpcError) {
      setError(friendly(rpcError.message));
      return;
    }
    setName("");
    router.refresh();
  }

  if (atLimit) {
    return (
      <p className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">
        You have reached the course limit for your current plan. Redeem a code on the Access page
        to add more.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1 space-y-2">
        <Label htmlFor="course-name" className="text-sm font-semibold text-ink">
          New course or subject
        </Label>
        <input
          id="course-name"
          placeholder="e.g. Data Management I"
          required
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-ink outline-none transition-colors placeholder:text-slate-400 focus:border-brand-indigo focus:ring-2 focus:ring-brand-indigo/30"
        />
      </div>
      <button
        type="submit"
        disabled={loading || name.trim().length === 0}
        className="h-12 rounded-full bg-brand-indigo px-6 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-60"
      >
        {loading ? "Adding..." : "Add course"}
      </button>
      {error && (
        <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700 sm:basis-full">
          {error}
        </p>
      )}
    </form>
  );
}