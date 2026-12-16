-- 012_indexes.sql - Performance indexes for hot query paths.
-- All idempotent (IF NOT EXISTS): safe to run on an existing DB, changes no data.

-- Dashboard: recent materials (order by created_at desc, limit 3)
create index if not exists idx_documents_user_created
  on public.documents (user_id, created_at desc);

-- Dashboard: find the "ready" doc / working doc
create index if not exists idx_documents_user_status
  on public.documents (user_id, status);

-- Dashboard + history: attempts filtered by status, ordered by submitted_at
create index if not exists idx_attempts_user_status_submitted
  on public.exam_attempts (user_id, status, submitted_at);

-- Weak-topics + results: answers joined by attempt
create index if not exists idx_answers_attempt
  on public.exam_answers (attempt_id);

-- Question bank counts per document
create index if not exists idx_questions_doc_user
  on public.questions (document_id, user_id);

-- Streak + activity: generations ordered by date
create index if not exists idx_generations_user_created
  on public.exam_generations (user_id, created_at desc);

-- Material preview: sections by document in position order
create index if not exists idx_sections_doc_position
  on public.document_sections (document_id, position);

-- Courses per user
create index if not exists idx_courses_user
  on public.courses (user_id);