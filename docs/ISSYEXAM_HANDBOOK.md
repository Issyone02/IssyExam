# IssyExam — Complete Project Handbook
_Last updated: 10 December 2026 · Author: Isaiah Olatere (ISSYONE) · Version 0.9 (Phase 4 complete)_

## 1. Executive Summary
IssyExam is an AI-powered exam-preparation web application that converts a student's own
course materials (PDF, Word .docx, PowerPoint .pptx) into timed, source-traceable practice
examinations. It extracts text page-by-page / slide-by-slide / section-by-section, uses
Google's Gemini models to write questions strictly from that content, runs a CBT-style
timed exam engine with server-owned timers and autosave, marks objective questions
deterministically, and tracks performance with streaks, score trends and per-topic history.
Access is monetised through time-boxed passes (Daily / Weekly / Monthly) sold as redeemable
codes, with a free trial of 5 practice exams.

## 2. Technology Stack
| Layer | Technology | Notes |
|---|---|---|
| Framework | Next.js 16.5 (App Router, Turbopack) | React 19, TypeScript strict |
| Styling | Tailwind CSS 4 + custom brand tokens | ink #0B0F1A, indigo #4F46E5, lime #D9F99D, paper #F4F5F7 |
| Backend data | Supabase (Postgres, Auth, Storage, RLS) | @supabase/ssr cookie-based sessions |
| AI | Google Gemini (REST, v1beta) | Model via AI_MODEL env (gemini-3.8-flash) |
| Document parsing | unpdf (PDF), mammoth (DOCX), jszip (PPTX) | Server-side extraction |
| Validation | Zod 4 | Every AI response validated before storage |
| Motion | Custom effects (Reveal, TiltCard, Spotlight, MagneticLink) | Respects prefers-reduced-motion |

## 3. Feature Inventory (by phase)
- **Phase 1 – Foundation:** email/password auth with friendly errors, proxy session
  middleware, RLS-protected schema, course management with plan-based limits.
- **Phase 2 – Materials:** private Storage bucket, chunked upload with progress + cancel,
  duplicate detection by SHA-256 hash, server-side extraction into `document_sections`,
  status pipeline (uploaded → processing → ready / failed) with auto-refresh and retry.
- **Phase 2.5 – Access & billing:** access codes (generate / redeem / revoke), plans
  (Daily/Weekly/Monthly), concurrent passes, extend-vs-new-course redemption choice,
  server-enforced generation limits.
- **Phase 3 – AI generation:** provider abstraction, material-only prompting with
  prompt-injection defence, JSON schema enforcement + normaliser layer, per-question
  source traceability (chunkId + page label), dedupe by content hash, authoritative
  limit accounting (`record_exam_generation`).
- **Phase 4 – Exam engine:** random paper sampling, server-owned deadline (`ends_at`),
  debounced autosave, flagging, question map, auto-submit on expiry, resume after refresh,
  deterministic objective marking inside `submit_exam_attempt` (SQL, transaction-locked),
  results review with per-question feedback, free retakes of the same paper, exam history
  grouped by day, dashboard score-trend chart + stats + streak (Lagos time).
- **Phase 4.5 – Account management:** profile editing, password change with re-auth,
  self-service account deletion (NDPA erasure) via security-definer cascade, session card
  with confirmed red logout.
- **UI/UX layer:** marketing landing page (hero with product mockups, subject marquee,
  dark how-it-works carousel, feature deck, lime theory section, FAQ, glowing CTA),
  split-panel auth, ink sidebar + mobile bottom nav, dark dot-grid Spotlight cards on
  every app page, mnemonic hints ("?") on all non-obvious controls.

## 4. Database Reference (Supabase Postgres)
Migrations live in `supabase/migrations/` and MUST run in order:
`001_core_schema.sql → 002_documents.sql → 003_questions.sql → 004_attempts.sql →
005_submit.sql → 006_retake.sql → 007_account.sql`

Core tables: profiles, plans, access_codes, user_access, courses, app_settings (001);
documents, document_sections (002); questions (003); exam_attempts, exam_answers (004).

Security-definer functions (business rules enforced in DB, not client):
- `create_course`, `redeem_access_code`, `admin_generate_codes` (001)
- `record_exam_generation` — limit check + counter bump (003)
- `start_exam_attempt`, `save_exam_answer` (004)
- `submit_exam_attempt` — locked grading transaction (005)
- `retake_exam_attempt` — free same-paper retake / resume (006)
- `delete_own_account` — full erasure cascade (007)

Row Level Security is enabled on every table; students can only ever read their own rows.
Writes that matter (limits, grading, deletion) happen only inside the functions above.

## 5. From-Scratch Setup (fresh machine)
1. Install Node.js 20+ and Git. Create accounts: GitHub, Supabase, Google AI Studio, Vercel.
2. Supabase → New project → copy URL + anon key.
3. SQL Editor: run migrations 001–007 in order. Then verify seeds:
   `select * from app_settings;` (expect free_tests_limit=5, free_max_courses, max_upload_mb=20)
   `select * from plans;` (expect Daily 1 day/10 gens, Weekly 7/20, Monthly 30/60).
   If plans are empty, add them via Table Editor with those values.
4. Storage: confirm a PRIVATE bucket named `documents` exists (created by 002).
5. Google AI Studio → Get API key → create key → copy.
6. Project: `npm install`, then create `.env.local`:
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   GEMINI_API_KEY=AIza...
   AI_MODEL=gemini-3.8-flash
7. `npm run dev` → http://localhost:3000. Register → upload a PDF → generate → sit exam.
8. Make yourself admin: `update public.profiles set role='admin' where email='you@...';`
   then use /admin/codes to generate passes.

## 6. Secrets & Keys Policy
- `.env.local` is git-ignored; NEVER commit keys. Production keys live only in the host's
  environment variables (Vercel → Settings → Environment Variables).
- Rotate the Gemini key if leaked; the Supabase anon key is safe to expose ONLY because
  RLS + security-definer functions enforce every rule server-side.
- The service-role key (if ever created) must never reach the browser or this repo.

## 7. AI Provider (Google Gemini)
- Endpoint: generativelanguage.googleapis.com v1beta `:generateContent`, JSON response mode.
- Model chosen by `AI_MODEL`; verify available models per key before deploying
  (free-tier model availability changes; gemini-3.8-flash current as at Dec 2026).
- Free tier: adequate for development/beta; requests may 429/503 under load (the app
  retries with backoff and shows a friendly busy message). Move to paid tier before
  public launch — free-tier terms permit Google processing of prompts.
- Swapping providers later = add a class implementing `LLMProvider` in
  `src/lib/ai/provider.ts` and change `getProvider()`; nothing else touches the vendor.

## 8. Deployment (free tier path)
1. Push repo to GitHub.
2. Vercel → Import project → framework auto-detected (Next.js).
3. Add the four env vars (Section 6) for Production/Preview.
4. Supabase → Authentication → URL Configuration: set Site URL to
   `https://your-app.vercel.app` and add it to Redirect URLs (plus `/auth/confirm` flow).
5. Deploy. Smoke-test: register, upload, generate, sit, submit, retake, delete-account
   on a throwaway user.
Alternatives: Netlify (Next runtime) or Cloudflare Pages (needs adapter) — Vercel is the
lowest-friction for App Router server features. Supabase free tier covers the DB/storage
for beta volumes; watch the 500 MB storage and 50 k monthly-active-user ceilings.

## 9. Security & Compliance Notes
- All limits/grading/deletion enforced in Postgres functions; client is never trusted.
- Correct answers never sent to the browser during a live attempt.
- Timers server-owned; late submits stamped `expired`; double-submit impossible
  (`for update` row lock + status check).
- Uploaded files private per-user; deletion removes Storage objects.
- NDPA: plain-language privacy commitments implemented (profile edit, password change,
  full erasure). Privacy/Terms pages still TO BE WRITTEN (footer links reserved).
- Auth hardening pending: re-enable email confirmation + custom SMTP before launch.

## 10. Troubleshooting Appendix (issues actually hit & fixed)
| Symptom | Cause | Fix |
|---|---|---|
| Garbled `Ã¢â‚¬Â¦` in buttons | UTF-8 mojibake from zip copies | Global replace `Ã¢â‚¬Â¦`→`...`, `Ã‚Â·`→`·` |
| Serif fonts everywhere | `--font-sans` circular var | `--font-sans: var(--font-geist-sans)` |
| `instant requires cacheComponents` | Config/segment mismatch | Removed cacheComponents; `dynamic="force-dynamic"` |
| Date.now prerender errors | Cache Components + session clock | cacheComponents off (re-enable later with Suspense) |
| Login/Logout button stuck "…ing" | Stale client state via router cache | Reset flags + hard navigation on logout |
| 404 model not found | Retired Gemini model name | List models per key; set AI_MODEL accordingly |
| 503 high demand | Free-tier saturation | Retry/backoff + friendly message; alt model |
| Batch rejected by Zod | Model invented field names | Explicit schema in prompt + normaliser layer |
| Submit 500 / bounce to exam | Missing UPDATE policies | Grading moved into `submit_exam_attempt` |
| `exam_generations_kind_check` violation | CHECK constraint vs 'custom' | Dropped constraint (kind is internal) |
| Landing reload loop | DevTools well-known probe redirected | Proxy returns 404 for `/.well-known/` |

## 11. Outstanding Work (roadmap)
1. **Phase 5:** AI theory/short-answer marking vs stored rubrics; lecturer-style feedback;
   unlock those types in timed exams; weak-topic engine ("practise your weakest topic").
2. Privacy & Terms pages (original, NDPA-aware) at /privacy and /terms.
3. Restyle register/forgot/reset + admin forms; finish mojibake sweep; branded 404/500.
4. Google OAuth (Supabase provider) + "Google sign-in is on" account chip.
5. Re-enable email confirmation with Brevo/SMTP templates branded IssyExam.
6. Payments automation: Paystack/Flutterwave webhook → auto-issue access codes.
7. OCR for scanned PDFs; admin analytics dashboard; export results as PDF.
8. Re-enable Cache Components with proper Suspense boundaries for edge speed.

## 12. User Glossary (mirrors the in-app hints)
Generation = one AI writing of new questions (costs 1). Sitting/retaking exams = free.
Ready / Processing / Failed = extraction states. Streak = consecutive active days (Lagos).
Flag = mark a question to revisit before submitting. Pass = time-boxed quota of
generations bought with a code. Source chip = the exact page/slide a question came from.