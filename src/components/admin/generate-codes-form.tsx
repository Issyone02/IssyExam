"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CopyButton } from "@/components/admin/copy-button";

type Plan = { id: string; name: string; duration_days: number; max_generations: number };

export function GenerateCodesForm({ plans }: { plans: Plan[] }) {
  const router = useRouter();
  const [planId, setPlanId] = useState(plans[0]?.id ?? "");
  const [count, setCount] = useState("1");
  const [batch, setBatch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [codes, setCodes] = useState<string[]>([]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setCodes([]);

    const n = Number(count);
    if (!Number.isInteger(n) || n < 1 || n > 100) {
      setError("Enter a number of codes between 1 and 100.");
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { data, error: rpcError } = await supabase.rpc("admin_generate_codes", {
      p_plan_id: planId,
      p_count: n,
      p_batch_label: batch.trim() || null,
    });
    setLoading(false);

    if (rpcError) {
      setError(
        rpcError.message.includes("forbidden")
          ? "You do not have permission to generate codes."
          : "Could not generate codes. Please try again."
      );
      return;
    }

    setCodes(((data ?? []) as { new_code: string }[]).map((row) => row.new_code));
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Generate codes</CardTitle>
        <CardDescription>
          Pick a plan, create the codes, then send them to students after they pay.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2 sm:col-span-3">
            <Label htmlFor="plan">Plan</Label>
            <select
              id="plan"
              value={planId}
              onChange={(e) => setPlanId(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
            >
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name} ({plan.duration_days} {plan.duration_days === 1 ? "day" : "days"},{" "}
                  {plan.max_generations} exams)
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="count">How many codes</Label>
            <Input
              id="count"
              type="number"
              min={1}
              max={100}
              value={count}
              onChange={(e) => setCount(e.target.value)}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="batch">Note (optional)</Label>
            <Input
              id="batch"
              placeholder="e.g. WhatsApp sales, 7 Dec"
              maxLength={80}
              value={batch}
              onChange={(e) => setBatch(e.target.value)}
            />
          </div>
          <div className="sm:col-span-3">
            <Button type="submit" disabled={loading || !planId}>
              {loading ? "Generating…" : "Generate codes"}
            </Button>
          </div>
        </form>

        {error && (
          <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {codes.length > 0 && (
          <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-emerald-900">
                {codes.length} {codes.length === 1 ? "code" : "codes"} created
              </p>
              <CopyButton text={codes.join("\n")} label="Copy all" />
            </div>
            <pre className="overflow-x-auto font-mono text-sm text-slate-900">{codes.join("\n")}</pre>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
