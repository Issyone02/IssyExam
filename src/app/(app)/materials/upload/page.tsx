import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { UploadForm } from "@/components/materials/upload-form";
import { Reveal } from "@/components/effects/reveal";
import { Spotlight } from "@/components/effects/spotlight";

   export const dynamic = "force-dynamic";

function Spark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
      <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" />
    </svg>
  );
}

function Check() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="mt-0.5 h-4 w-4 shrink-0 text-lime"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
    >
      <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default async function UploadPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [coursesRes, settingRes] = await Promise.all([
    supabase.from("courses").select("id, name").eq("user_id", user.id).order("name"),
    supabase.from("app_settings").select("value").eq("key", "max_upload_mb").maybeSingle(),
  ]);
  const maxMb = Number(settingRes.data?.value ?? 20);
  const tips = [
    "Text-based PDFs, Word (.docx) and PowerPoint (.pptx) files read best",
    "One subject per file keeps your topics clean",
    `Up to ${maxMb} MB per file`,
  ];

  return (
    <div className="space-y-6">
      <Reveal>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          Upload material
        </h1>
        <p className="mt-1 text-slate-600">
          Add your notes, slides or PDFs. IssyExam reads them page by page so questions can point
          back to the exact source.
        </p>
      </Reveal>

      <Spotlight className="dot-grid rounded-3xl bg-ink" color="rgba(217,249,157,0.14)">
        <div className="p-6 sm:p-8">
          <p className="flex items-center gap-2 text-sm font-semibold text-lime">
            <Spark /> Before you upload
          </p>
          <ul className="mt-4 space-y-3">
            {tips.map((tip) => (
              <li key={tip} className="flex items-start gap-3 text-sm text-slate-200">
                <Check />
                {tip}
              </li>
            ))}
          </ul>
        </div>
      </Spotlight>

      <Reveal delay={100}>
        <section className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
          <UploadForm courses={coursesRes.data ?? []} userId={user.id} maxMb={maxMb} />
        </section>
      </Reveal>
    </div>
  );
}