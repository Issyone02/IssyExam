import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { TYPE_LABEL, UUID_PATTERN, formatSize, unitLabel, type FileType } from "@/lib/files";
import { AutoRefresh } from "@/components/materials/auto-refresh";
import { DeleteDocumentButton } from "@/components/materials/delete-document-button";
import { RetryButton } from "@/components/materials/retry-button";
import { StatusBadge } from "@/components/materials/status-badge";
import { Reveal } from "@/components/effects/reveal";
import { TiltCard } from "@/components/effects/tilt-card";
import { Spotlight } from "@/components/effects/spotlight";
import { Hint, Tip } from "@/components/ui/hint";

   export const dynamic = "force-dynamic";

type DocRow = {
  id: string;
  name: string;
  file_type: FileType;
  file_size: number;
  status: string;
  error_message: string | null;
  page_count: number | null;
  created_at: string;
  storage_path: string;
  courses: { name: string } | { name: string }[] | null;
};

function Spark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
      <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" />
    </svg>
  );
}

export default async function MaterialsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; course?: string; sort?: string }>;
}) {
  const { q, course, sort } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const search = (q ?? "").replace(/[%_,()]/g, "").trim();
  const courseFilter = course && UUID_PATTERN.test(course) ? course : "";
  let query = supabase
    .from("documents")
    .select(
      "id, name, file_type, file_size, status, error_message, page_count, created_at, storage_path, courses(name)"
    )
    .eq("user_id", user.id);
  if (search) query = query.ilike("name", `%${search}%`);
  if (courseFilter) query = query.eq("course_id", courseFilter);
  query =
    sort === "name"
      ? query.order("name", { ascending: true })
      : query.order("created_at", { ascending: sort === "oldest" });
  const [docsRes, coursesRes, totalRes, readyRes, pagesRes] = await Promise.all([
    query,
    supabase.from("courses").select("id, name").eq("user_id", user.id).order("name"),
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    supabase
      .from("documents")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "ready"),
    supabase
      .from("documents")
      .select("page_count")
      .eq("user_id", user.id)
      .eq("status", "ready")
      .limit(500),
  ]);
  const docs = (docsRes.data ?? []) as DocRow[];
  const working = docs.some((d) => d.status === "uploaded" || d.status === "processing");
  const filtered = Boolean(search || courseFilter);
  const total = totalRes.count ?? 0;
  const ready = readyRes.count ?? 0;
  const pagesRead = (pagesRes.data ?? []).reduce(
    (n: number, r: { page_count: number | null }) => n + (r.page_count ?? 0),
    0
  );

  return (
    <div className="space-y-6">
      <AutoRefresh active={working} />
      <Reveal>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Materials</h1>
          <p className="mt-1 flex items-center gap-2 text-slate-600">
            Everything you have uploaded, ready for exam practice.
            <Hint text="Ready = fully read and question-ready. Processing = still being read. Failed = unreadable file; fix it and use Try again." />
          </p>
      </Reveal>

      <Spotlight className="dot-grid rounded-3xl bg-ink" color="rgba(217,249,157,0.14)">
        <div className="flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-lime">
              <Spark /> Your library
            </p>
            <p className="mt-2 text-3xl font-extrabold tracking-tight text-white">
              {total} {total === 1 ? "material" : "materials"}
              <span className="ml-2 text-lg font-semibold text-slate-300">
                · {pagesRead} pages read
              </span>
            </p>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-300">
              Every page and slide is indexed, so each question can point back to exactly where it
              came from.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-lime px-3 py-1 text-xs font-bold text-ink">
              {ready} ready
            </span>
            {total - ready > 0 && (
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-200">
                {total - ready} other
              </span>
            )}
          <Tip text="PDF, Word or PowerPoint. IssyExam reads it page by page in a few seconds.">
          <Link
            href="/materials/upload"
            className="rounded-full bg-brand-indigo px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500"
          >
            Upload material
          </Link>
        </Tip>
          </div>
        </div>
      </Spotlight>

      <Reveal delay={60}>
        <form
          action="/materials"
          className="flex flex-col gap-3 rounded-3xl bg-white p-4 ring-1 ring-black/5 sm:flex-row"
        >
          <input
            name="q"
            defaultValue={search}
            placeholder="Search by name"
            className="h-11 flex-1 rounded-2xl border border-slate-200 bg-white px-4 text-sm text-ink outline-none transition-colors placeholder:text-slate-400 focus:border-brand-indigo focus:ring-2 focus:ring-brand-indigo/30"
          />
          <select
            name="course"
            defaultValue={courseFilter}
            className="h-11 rounded-2xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
          >
            <option value="">All courses</option>
            {(coursesRes.data ?? []).map((c: { id: string; name: string }) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            name="sort"
            defaultValue={sort ?? "newest"}
            className="h-11 rounded-2xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name (A to Z)</option>
          </select>
          <button
            type="submit"
            className="h-11 rounded-full border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
          >
            Apply
          </button>
        </form>
      </Reveal>

      {docs.length === 0 ? (
        <Reveal delay={100}>
          <div className="space-y-2 rounded-3xl bg-white p-8 text-sm text-slate-600 ring-1 ring-black/5">
            <p>
              {filtered ? "No materials match your search." : "You have not uploaded anything yet."}
            </p>
            {!filtered && (
              <Link
                href="/materials/upload"
                className="font-semibold text-brand-indigo hover:underline"
              >
                Upload your first material
              </Link>
            )}
          </div>
        </Reveal>
      ) : (
        <ul className="space-y-3">
          {docs.map((doc, i) => {
            const courseName = Array.isArray(doc.courses)
              ? doc.courses[0]?.name
              : doc.courses?.name;
            return (
              <li key={doc.id}>
                <Reveal delay={i * 70}>
                  <TiltCard className="rounded-3xl bg-white ring-1 ring-black/5">
                    <div className="p-5">
                      <div className="flex items-center gap-4">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-indigo-soft text-xs font-bold text-brand-indigo">
                          {TYPE_LABEL[doc.file_type]}
                        </span>
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/materials/${doc.id}`}
                            className="block truncate font-bold text-ink hover:underline"
                          >
                            {doc.name}
                          </Link>
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                            <StatusBadge status={doc.status} />
                            <span>{formatSize(doc.file_size)}</span>
                            {doc.page_count != null && (
                              <span>{unitLabel(doc.file_type, doc.page_count)}</span>
                            )}
                            {courseName && <span>{courseName}</span>}
                            <span>{formatDate(doc.created_at)}</span>
                          </p>
                        </div>
                      </div>
                      {doc.status === "failed" && doc.error_message && (
                        <p className="mt-3 rounded-2xl bg-red-50 p-3 text-xs text-red-700">
                          {doc.error_message}
                        </p>
                      )}
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Link
                          href={`/materials/${doc.id}`}
                          className="rounded-full bg-brand-indigo px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-500"
                        >
                          Open
                        </Link>
                        {(doc.status === "failed" || doc.status === "uploaded") && (
                          <RetryButton id={doc.id} />
                        )}
                        <DeleteDocumentButton
                          id={doc.id}
                          name={doc.name}
                          storagePath={doc.storage_path}
                        />
                      </div>
                    </div>
                  </TiltCard>
                </Reveal>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}