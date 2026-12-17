// src/app/api/ai/generate/route.ts — REPLACE ENTIRE FILE
import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getAccessSummary } from "@/lib/access";
import { AIError, getProvider } from "@/lib/ai/provider";
import { buildGenerationMessages, pageLabel, type SourceChunk } from "@/lib/ai/prompts";
import { generatedQuestion, type GeneratedQuestion } from "@/lib/ai/schemas";
import { normalizeQuestion } from "@/lib/ai/normalize";
import { extractQuestionObjects } from "@/lib/ai/salvage";

export const maxDuration = 300;

const RequestBody = z.object({
  documentId: z.uuid(),
  mix: z.object({
    mcq: z.number().int().min(0).max(40),
    true_false: z.number().int().min(0).max(40),
    fill_gap: z.number().int().min(0).max(40),
    short_answer: z.number().int().min(0).max(40),
    theory: z.number().int().min(0).max(40),
  }),
  difficulty: z.enum(["easy", "medium", "hard", "mixed"]),
});

type Mix = z.infer<typeof RequestBody>["mix"];
type SectionRow = {
  id: string;
  kind: "page" | "slide" | "section";
  position: number;
  page_number: number | null;
  heading: string | null;
  content: string;
  word_count: number | null;
};
type Payload = { status: number; body: Record<string, unknown> };

const flights = new Map<string, Promise<Payload>>();

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(label)), ms);
    p.then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); }
    );
  });
}



const mixTotal = (m: Mix) => m.mcq + m.true_false + m.fill_gap + m.short_answer + m.theory;

// Large papers are written in small batches so no single reply can exceed the
// model's output limit. Theory and short answer are capped per batch because
// their rubrics make them the longest objects.
function splitMix(mix: Mix): Mix[] {
  const remaining: Mix = { ...mix };
  const batches: Mix[] = [];
  const CAP = 10;
  const THEORY_CAP = 2;
  const SHORT_CAP = 3;
  let guard = 0;
  while (mixTotal(remaining) > 0 && guard < 12) {
    guard++;
    const b: Mix = { mcq: 0, true_false: 0, fill_gap: 0, short_answer: 0, theory: 0 };
    let left = CAP;
    b.theory = Math.min(remaining.theory, THEORY_CAP, left);
    remaining.theory -= b.theory;
    left -= b.theory;
    b.short_answer = Math.min(remaining.short_answer, SHORT_CAP, left);
    remaining.short_answer -= b.short_answer;
    left -= b.short_answer;
    for (const k of ["mcq", "true_false", "fill_gap"] as const) {
      const n = Math.min(remaining[k], left);
      b[k] = n;
      remaining[k] -= n;
      left -= n;
    }
    if (mixTotal(b) === 0) break;
    batches.push(b);
  }
  return batches;
}

function tokensFor(b: Mix): number {
  return Math.min(16384, 4096 + b.theory * 2048 + b.short_answer * 512);
}

function hashFor(type: string, statement: string) {
  const norm = `${type}:${statement.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()}`;
  return createHash("sha256").update(norm).digest("hex").slice(0, 16);
}

function toRow(
  q: GeneratedQuestion,
  chunk: SourceChunk,
  userId: string,
  doc: { id: string; course_id: string }
) {
  const base = {
    user_id: userId,
    document_id: doc.id,
    course_id: doc.course_id,
    source_section_id: chunk.id,
    source_label: pageLabel(chunk),
    difficulty: q.difficulty,
    explanation: q.explanation,
    type: q.type,
  };
  switch (q.type) {
    case "mcq":
      return {
        ...base,
        statement: q.statement,
        options: q.options,
        correct_index: q.correctIndex,
        correct_value: null,
        content_hash: hashFor("mcq", q.statement),
      };
    case "true_false":
      return {
        ...base,
        statement: q.statement,
        options: null,
        correct_index: null,
        correct_value: { answer: q.answer },
        content_hash: hashFor("true_false", q.statement),
      };
    case "fill_gap":
      return {
        ...base,
        statement: q.sentence,
        options: null,
        correct_index: null,
        correct_value: { accepted: q.acceptedAnswers },
        content_hash: hashFor("fill_gap", q.sentence),
      };
    case "short_answer":
      return {
        ...base,
        statement: q.statement,
        options: null,
        correct_index: null,
        correct_value: { model_answer: q.modelAnswer, key_points: q.keyPoints },
        content_hash: hashFor("short_answer", q.statement),
      };
    case "theory":
      return {
        ...base,
        statement: q.statement,
        options: null,
        correct_index: null,
        correct_value: { marks: q.marks, model_answer: q.modelAnswer, rubric: q.rubric },
        content_hash: hashFor("theory", q.statement),
      };
  }
}

async function runGeneration(userId: string, input: z.infer<typeof RequestBody>): Promise<Payload> {
  const supabase = await createClient();
  const { documentId, mix, difficulty } = input;
  const requested = mixTotal(mix);
  if (requested < 1 || requested > 40) {
    return { status: 400, body: { ok: false, error: "invalid_request" } };
  }

  const { data: doc } = await supabase
    .from("documents")
    .select("id, name, status, course_id, courses(name)")
    .eq("id", documentId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!doc) return { status: 404, body: { ok: false, error: "document_not_found" } };
  if (doc.status !== "ready") return { status: 409, body: { ok: false, error: "document_not_ready" } };

  const summary = await getAccessSummary(supabase, userId);
  const hasCapacity =
    summary.passes.length > 0
      ? summary.passes.some((p) => p.generations_used < p.generations_allowed)
      : summary.freeUsed < summary.freeLimit;
  if (!hasCapacity) return { status: 402, body: { ok: false, error: "generation_limit" } };

  const { data: sections } = await supabase
    .from("document_sections")
    .select("id, kind, position, page_number, heading, content, word_count")
    .eq("document_id", documentId)
    .order("position", { ascending: true })
    .limit(200);
  const CHUNK_BUDGET = 12_000;
  const chunks: SourceChunk[] = [];
  let budget = CHUNK_BUDGET;
  for (const s of (sections ?? []) as SectionRow[]) {
    if ((s.word_count ?? 0) < 40) continue;
    if (s.content.length > budget && chunks.length > 0) break;
    chunks.push({
      id: s.id,
      kind: s.kind,
      position: s.position,
      pageNumber: s.page_number,
      heading: s.heading,
      content: s.content,
    });
    budget -= Math.min(s.content.length, 2600);
    if (budget <= 0) break;
  }
  if (chunks.length === 0) return { status: 422, body: { ok: false, error: "insufficient_content" } };

  const { data: existing } = await supabase
    .from("questions")
    .select("content_hash")
    .eq("user_id", userId)
    .eq("document_id", documentId);
  const seen = new Set((existing ?? []).map((r: { content_hash: string }) => r.content_hash));

  const courses = doc.courses as unknown as { name?: string } | { name?: string }[] | null;
  const courseName = Array.isArray(courses)
    ? (courses[0]?.name ?? null)
    : (courses?.name ?? null);
  const chunkById = new Map(chunks.map((c) => [c.id, c]));
  const provider = getProvider();

  const accepted: GeneratedQuestion[] = [];
  let rateLimited: AIError | null = null;
  let hardFailure: AIError | null = null;
  let anyTimeout = false;

  // Run batches concurrently so a multi-batch paper (e.g. 3 theory) finishes in
  // roughly ONE batch's time instead of the sum — this keeps it under Vercel's
  // 60s Hobby ceiling. Dedup happens once after all batches settle.
  const batchResults = await Promise.allSettled(
    splitMix(mix).map(async (batch) => {
      const messages = buildGenerationMessages(chunks, {
        materialName: doc.name,
        courseName,
        mix: batch,
        difficulty,
      });
      const result = await withTimeout(
        provider.generate(messages, { temperature: 0.5, maxTokens: tokensFor(batch) }),
        45000,
        "generation_timeout"
      );
      const objects = extractQuestionObjects(result.text);
      const out: { q: GeneratedQuestion; hash: string }[] = [];
      for (const item of objects) {
        const v = generatedQuestion.safeParse(normalizeQuestion(item));
        if (!v.success) continue;
        const q = v.data;
        const chunk = chunkById.get(q.source.chunkId);
        if (!chunk) continue;
        out.push({ q, hash: hashFor(q.type, q.type === "fill_gap" ? q.sentence : q.statement) });
      }
      if (out.length === 0) {
        console.warn("[ai] batch yielded no usable questions; head:", result.text.slice(0, 300));
      }
      return out;
    })
  );

  for (const r of batchResults) {
    if (r.status === "fulfilled") {
      for (const { q, hash } of r.value) {
        if (seen.has(hash)) continue;
        seen.add(hash);
        accepted.push(q);
      }
    } else {
      const err = r.reason;
      if (err instanceof AIError && err.kind === "rate_limited" && !rateLimited) rateLimited = err;
      if (err instanceof AIError && (err.kind === "auth" || err.kind === "not_configured") && !hardFailure)
        hardFailure = err;
      if (err instanceof Error && err.message === "generation_timeout") anyTimeout = true;
      console.error("[ai] batch failed:", err);
    }
  }

  if (accepted.length === 0) {
    if (anyTimeout) {
      return {
        status: 504,
        body: {
          ok: false,
          error: "generation_timeout",
          message: "The AI took too long to respond. Tap Generate again — duplicates are skipped and only new questions count.",
        },
      };
    }
    if (rateLimited) {
      return {
        status: 429,
        body: {
          ok: false,
          error: "rate_limited",
          message: rateLimited.message,
          retryAfter: rateLimited.retryAfterSeconds,
        },
      };
    }
    if (hardFailure) {
      return {
        status: 502,
        body: { ok: false, error: hardFailure.kind, message: hardFailure.message },
      };
    }
    return { status: 502, body: { ok: false, error: "invalid_ai_response" } };
  }

  const rows = accepted.map((q) => toRow(q, chunkById.get(q.source.chunkId)!, userId, doc));

  const { data: recorded, error: recordError } = await supabase.rpc("record_exam_generation", {
    p_document_id: documentId,
    p_kind: "custom",
  });
  
  // Increment the daily counter (resets automatically at midnight Lagos time)
  await supabase.rpc("increment_daily_generation", { p_user_id: userId });
  
  if (recordError) {
    console.error("[ai] record_exam_generation failed:", recordError.message);
    return {
      status: 500,
      body: {
        ok: false,
        error: "generation_record_failed",
        message:
          "The generation could not be recorded. If 003_questions.sql has not been run in Supabase yet, run it now and retry.",
      },
    };
  }
  const rec = recorded as { ok: boolean; reason?: string; generation_id?: string } | null;
  if (!rec?.ok) return { status: 402, body: { ok: false, error: rec?.reason ?? "generation_limit" } };

  const withGen = rows.map((r) => ({ ...r, generation_id: rec.generation_id }));
  const { error: insertError } = await supabase.from("questions").insert(withGen);
  if (insertError) {
    console.error("[ai] insert failed:", insertError.message);
    return { status: 500, body: { ok: false, error: "insert_failed" } };
  }

    // Increment daily generation counter
  await supabase.rpc("increment_daily_generations", { user_id: userId });

  const byType = withGen.reduce<Record<string, number>>((acc, r) => {
    acc[r.type] = (acc[r.type] ?? 0) + 1;
    return acc;
  }, {});
  return {
    status: 200,
    body: {
      ok: true,
      generationId: rec.generation_id,
      created: withGen.length,
      requested,
      partial: withGen.length < requested,
      byType,
    },
  };
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false, error: "not_authenticated" }, { status: 401 });

  const body = RequestBody.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ ok: false, error: "invalid_request" }, { status: 400 });

  const existing = flights.get(user.id);
  if (existing) {
    const shared = await existing;
    return NextResponse.json(shared.body, { status: shared.status });
  }
  const flight = runGeneration(user.id, body.data).finally(() => flights.delete(user.id));
  flights.set(user.id, flight);
  const result = await flight;
  return NextResponse.json(result.body, { status: result.status });
}