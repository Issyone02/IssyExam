import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAccessSummary } from "@/lib/access";
import { formatDate } from "@/lib/format";
import { CreateCourseForm } from "@/components/app/create-course-form";
import { DeleteCourseButton } from "@/components/app/delete-course-button";
import { Reveal } from "@/components/effects/reveal";
import { TiltCard } from "@/components/effects/tilt-card";
import { Spotlight } from "@/components/effects/spotlight";

   export const dynamic = "force-dynamic";

const TONES = {
  slate: "bg-slate-100 text-slate-600",
  green: "bg-lime text-ink",
  amber: "bg-amber-100 text-amber-800",
};

function Spark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
      <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" />
    </svg>
  );
}

export default async function CoursesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [summary, coursesRes, accessRes] = await Promise.all([
    getAccessSummary(supabase, user.id),
    supabase
      .from("courses")
      .select("id, name, created_at, access_id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase.from("user_access").select("id, expires_at").eq("user_id", user.id),
  ]);
  const courses = (coursesRes.data ?? []) as {
    id: string;
    name: string;
    created_at: string;
    access_id: string | null;
  }[];
  const expiries = new Map<string, string>(
    (accessRes.data ?? []).map((a: { id: string; expires_at: string }) => [a.id, a.expires_at])
  );
  const currentAccessId = summary.access?.id ?? null;
  const allowed = summary.access?.max_courses ?? summary.freeMaxCourses;
  const used = courses.filter((c) => c.access_id === currentAccessId).length;
  const atLimit = used >= allowed;
  const leadPass = summary.passes[0] ?? null;

  function statusOf(course: { access_id: string | null }) {
    if (!course.access_id) return { label: "Free trial", tone: TONES.slate };
    const expires = expiries.get(course.access_id);
    if (expires && new Date(expires).getTime() > Date.now()) {
      return { label: `Active until ${formatDate(expires)}`, tone: TONES.green };
    }
    return { label: "Pass ended", tone: TONES.amber };
  }

  return (
    <div className="space-y-6">
      <Reveal>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Courses</h1>
        <p className="mt-1 text-slate-600">
          Organise your materials by course or subject. {used} of {allowed} courses used on your
          current plan.
        </p>
      </Reveal>

      <Spotlight className="dot-grid rounded-3xl bg-ink" color="rgba(217,249,157,0.14)">
        <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-lime">
              <Spark /> Your course slots
            </p>
            <p className="mt-2 text-3xl font-extrabold tracking-tight text-white">
              {used} of {allowed}{" "}
              <span className="text-lg font-semibold text-slate-300">courses used</span>
            </p>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-300">
              {atLimit
                ? "Every slot on this pass is full. Redeem a code to open room for more subjects."
                : "Each course keeps one subject's materials and practice tests together."}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
            <Link
              href="/access"
              className="rounded-full bg-lime px-6 py-3 text-sm font-bold text-ink transition-transform hover:scale-[1.02]"
            >
              Manage access
            </Link>
            <span className="text-xs text-slate-400">
              {leadPass
                ? `${leadPass.plan ?? "Your"} pass · ends ${formatDate(leadPass.expires_at)}`
                : "Free trial"}
            </span>
          </div>
        </div>
      </Spotlight>

      <Reveal delay={80}>
        <section className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
          <CreateCourseForm accessId={currentAccessId} atLimit={atLimit} />
        </section>
      </Reveal>

      {courses.length === 0 ? (
        <Reveal delay={120}>
          <div className="rounded-3xl bg-white p-8 text-sm text-slate-600 ring-1 ring-black/5">
            No courses yet. Add your first one above to get started.
          </div>
        </Reveal>
      ) : (
        <ul className="space-y-3">
          {courses.map((course, i) => {
            const status = statusOf(course);
            return (
              <li key={course.id}>
                <Reveal delay={i * 70}>
                  <TiltCard className="rounded-3xl bg-white ring-1 ring-black/5">
                    <div className="flex items-center justify-between gap-4 p-5">
                      <div className="min-w-0">
                        <p className="truncate font-bold text-ink">{course.name}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className={`rounded-full px-2.5 py-0.5 font-semibold ${status.tone}`}>
                            {status.label}
                          </span>
                          <span>Added {formatDate(course.created_at)}</span>
                        </div>
                      </div>
                      <DeleteCourseButton id={course.id} name={course.name} />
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