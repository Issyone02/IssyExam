import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { TYPE_LABEL, UUID_PATTERN, formatSize, unitLabel, type FileType } from "@/lib/files";
import { AutoRefresh } from "@/components/materials/auto-refresh";
import { DeleteDocumentButton } from "@/components/materials/delete-document-button";
import { RetryButton } from "@/components/materials/retry-button";
import { StatusBadge } from "@/components/materials/status-badge";

export const dynamic = "force-dynamic";

const KIND_LABEL: Record<string, string> = { page: "Page", slide: "Slide", section: "Section" };

type SectionRow = {
  position: number;
  kind: string;
  page_number: number | null;
  heading: string | null;
};

export default async function MaterialPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ p?: string }>;
}) {
  const { id } = await params;
  const { p } = await searchParams;
  if (!UUID_PATTERN.test(id)) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: doc } = await supabase
    .from("documents")
    .select(
      "id, name, file_type, file_size, status, error_message, page_count, word_count, created_at, storage_path, courses(name)"
    )
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!doc) notFound();

  const fileType = doc.file_type as FileType;
  const courses = doc.courses as unknown as { name?: string } | { name?: string }[] | null;
  const courseName = Array.isArray(courses) ? courses[0]?.name : courses?.name;

  const { data: sectionRows } = await supabase
    .from("document_sections")
    .select("position, kind, page_number, heading")
    .eq("document_id", id)
    .order("position");
  const sections = (sectionRows ?? []) as SectionRow[];

  const requested = Number(p);
  const selected =
    Number.isInteger(requested) && requested > 0 ? requested : (sections[0]?.position ?? 1);

  const [contentRes, urlRes] = await Promise.all([
    supabase
      .from("document_sections")
      .select("heading, content, kind, page_number")
      .eq("document_id", id)
      .eq("position", selected)
      .maybeSingle(),
    supabase.storage.from("documents").createSignedUrl(doc.storage_path, 3600),
  ]);

  const current = contentRes.data;
  const fileUrl = urlRes.data?.signedUrl ?? null;
  const working = doc.status === "uploaded" || doc.status === "processing";

  return (
    <div className="space-y-6">
      <AutoRefresh active={working} />

      <Link href="/materials" className="text-sm font-medium text-indigo-600 hover:underline">
        Back to materials
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <h1 className="break-words text-2xl font-bold tracking-tight text-[#0B1F4B]">{doc.name}</h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <StatusBadge status={doc.status} />
            <span>{TYPE_LABEL[fileType]}</span>
            <span>{formatSize(doc.file_size)}</span>
            {doc.page_count != null && <span>{unitLabel(fileType, doc.page_count)}</span>}
            {doc.word_count != null && <span>{doc.word_count.toLocaleString("en-GB")} words</span>}
            {courseName && <span>{courseName}</span>}
            <span>Uploaded {formatDate(doc.created_at)}</span>
          </div>
        </div>
        <div className="flex gap-2">
          {fileUrl && (
            <a
              href={fileUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-md border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Open original
            </a>
          )}
          <DeleteDocumentButton
            id={doc.id}
            name={doc.name}
            storagePath={doc.storage_path}
            redirectTo="/materials"
          />
        </div>
      </div>

      {working && (
        <p className="rounded-md bg-indigo-50 p-3 text-sm text-indigo-800">
          Reading your document. This page updates by itself.
        </p>
      )}

      {doc.status === "failed" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-red-50 p-3 text-sm text-red-700">
          <p>{doc.error_message ?? "This file could not be processed."}</p>
          <RetryButton id={doc.id} />
        </div>
      )}

      {doc.status === "ready" && (
        <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
          <nav aria-label="Contents" className="max-h-[70vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-2">
            {sections.map((s) => (
              <Link
                key={s.position}
                href={`/materials/${id}?p=${s.position}`}
                aria-current={s.position === selected ? "true" : undefined}
                className={`block rounded-lg px-3 py-2 text-sm transition-colors ${
                  s.position === selected
                    ? "bg-indigo-50 font-medium text-indigo-700"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span className="text-xs text-slate-500">
                  {KIND_LABEL[s.kind] ?? "Part"} {s.page_number ?? s.position}
                </span>
                <span className="block truncate">{s.heading ?? "Untitled"}</span>
              </Link>
            ))}
          </nav>

          <div className="space-y-4">
            {fileType === "pdf" && fileUrl && (
              <iframe
                key={selected}
                src={`${fileUrl}#page=${selected}`}
                title={`${doc.name}, page ${selected}`}
                className="h-[70vh] w-full rounded-xl border border-slate-200 bg-white"
              />
            )}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                Extracted text
                {current ? ` · ${KIND_LABEL[current.kind] ?? "Part"} ${current.page_number ?? selected}` : ""}
              </p>
              {current ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{current.content}</p>
              ) : (
                <p className="text-sm text-slate-500">No text was extracted from this part.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
