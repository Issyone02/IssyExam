import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ExtractionError, extractDocument } from "@/lib/extract";
import { UUID_PATTERN, type FileType } from "@/lib/files";

export const maxDuration = 60;

const BATCH_SIZE = 100;

// Reads an uploaded file, extracts its text, and saves it page by page.
export async function POST(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ ok: false, error: "Document not found." }, { status: 404 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false, error: "Please log in again." }, { status: 401 });

  // Row-level security also guarantees this can only be the caller's own document.
  const { data: doc } = await supabase
    .from("documents")
    .select("id, file_type, file_size, storage_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!doc) return NextResponse.json({ ok: false, error: "Document not found." }, { status: 404 });

  await supabase.from("documents").update({ status: "processing", error_message: null }).eq("id", id);

  async function fail(message: string, status = 422) {
    await supabase.from("documents").update({ status: "failed", error_message: message }).eq("id", id);
    return NextResponse.json({ ok: false, error: message }, { status });
  }

  const { data: setting } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", "max_upload_mb")
    .maybeSingle();
  const maxBytes = Number(setting?.value ?? 20) * 1024 * 1024;
  if (doc.file_size > maxBytes) {
    return fail(`This file is larger than ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  }

  const { data: blob, error: downloadError } = await supabase.storage
    .from("documents")
    .download(doc.storage_path);
  if (downloadError || !blob) {
    return fail("We could not read the uploaded file. Please upload it again.", 500);
  }
  const buffer = await blob.arrayBuffer();
  if (buffer.byteLength > maxBytes) return fail("This file is larger than the allowed size.");

  let extraction;
  try {
    extraction = await extractDocument(doc.file_type as FileType, buffer);
  } catch (err) {
    if (err instanceof ExtractionError) return fail(err.message);
    console.error("Extraction failed", err);
    return fail("Something went wrong while reading this file. Please try again.", 500);
  }

  await supabase.from("document_sections").delete().eq("document_id", id);
  const rows = extraction.sections.map((s) => ({ ...s, document_id: id, user_id: user.id }));
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const { error } = await supabase.from("document_sections").insert(rows.slice(i, i + BATCH_SIZE));
    if (error) {
      await supabase.from("document_sections").delete().eq("document_id", id);
      return fail("Could not save the extracted text. Please try again.", 500);
    }
  }

  const wordCount = rows.reduce((n, r) => n + r.word_count, 0);
  await supabase
    .from("documents")
    .update({
      status: "ready",
      error_message: null,
      page_count: extraction.unitCount,
      word_count: wordCount,
      processed_at: new Date().toISOString(),
    })
    .eq("id", id);

  return NextResponse.json({ ok: true, units: extraction.unitCount, words: wordCount });
}
