import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const Body = z.object({ attemptId: z.uuid() });

type SubmitResult = {
  ok: boolean;
  reason?: string;
  status?: string;
  correct?: number;
  total?: number;
  percent?: number;
};

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false, error: "not_authenticated" }, { status: 401 });

  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ ok: false, error: "invalid_request" }, { status: 400 });
  }

  // All marking happens inside the database function: ownership check,
  // deadline check, deterministic grading, score write. No client input.
  const { data, error } = await supabase.rpc("submit_exam_attempt", {
    p_attempt_id: body.data.attemptId,
  });
  if (error) {
    console.error("[exam] submit failed:", error.message);
    return NextResponse.json({ ok: false, error: "submit_failed" }, { status: 500 });
  }

  const result = data as SubmitResult | null;
  if (!result?.ok) {
    const status =
      result?.reason === "already_submitted" ? 409 : result?.reason === "not_found" ? 404 : 403;
    return NextResponse.json({ ok: false, ...result }, { status });
  }
  return NextResponse.json(result);
}