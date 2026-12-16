"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const LEVELS = [
  "Secondary school",
  "Polytechnic / College",
  "University (Undergraduate)",
  "University (Postgraduate)",
  "Professional / Certification",
  "Other",
];

const FIELD =
  "h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-ink outline-none transition-colors placeholder:text-slate-400 focus:border-brand-indigo focus:ring-2 focus:ring-brand-indigo/30";

export function ProfileForm({
  userId,
  profile,
}: {
  userId: string;
  profile: {
    full_name: string | null;
    field_of_study: string | null;
    institution: string | null;
    academic_level: string | null;
  };
}) {
  const [name, setName] = useState(profile.full_name ?? "");
  const [field, setField] = useState(profile.field_of_study ?? "");
  const [institution, setInstitution] = useState(profile.institution ?? "");
  const [level, setLevel] = useState(profile.academic_level ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    setSaving(true);
    setMessage(null);
    const { error } = await createClient()
      .from("profiles")
      .update({
        full_name: name.trim() || null,
        field_of_study: field.trim() || null,
        institution: institution.trim() || null,
        academic_level: level || null,
      })
      .eq("id", userId);
    setSaving(false);
    setMessage(
      error
        ? { ok: false, text: "Could not save your profile. Please try again." }
        : { ok: true, text: "Profile saved." }
    );
  }

  return (
    <div className="h-full rounded-3xl bg-white p-6 ring-1 ring-black/5">
      <h2 className="text-lg font-bold text-ink">Profile</h2>
      <div className="mt-4 space-y-3">
        <label className="block space-y-1 text-xs font-semibold text-slate-600">
          Full name
          <input value={name} onChange={(e) => setName(e.target.value)} className={FIELD} />
        </label>
        <label className="block space-y-1 text-xs font-semibold text-slate-600">
          What are you studying? (optional)
          <input
            value={field}
            onChange={(e) => setField(e.target.value)}
            placeholder="For example, Medicine, Law, Computer Science"
            className={FIELD}
          />
        </label>
        <label className="block space-y-1 text-xs font-semibold text-slate-600">
          Institution (optional)
          <input
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            className={FIELD}
          />
        </label>
        <label className="block space-y-1 text-xs font-semibold text-slate-600">
          Academic level (optional)
          <select value={level} onChange={(e) => setLevel(e.target.value)} className={FIELD}>
            <option value="">Select</option>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button
        type="button"
        onClick={save}
        disabled={saving}
          className="inline-flex mt-4 items-center justify-center gap-2 rounded-full bg-brand-indigo px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-60"
      >
        {saving && (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
        )}
        {saving ? "Saving..." : "Save changes"}
      </button>
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`mt-3 rounded-2xl p-3 text-sm ${
            message.ok ? "bg-lime-bg text-ink" : "bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}