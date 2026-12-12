-- =====================================================================
-- IssyExam Â· Phase 2 Â· Documents (run once in Supabase SQL Editor)
-- =====================================================================

insert into public.app_settings (key, value, description) values
  ('max_upload_mb', '20', 'Maximum upload size per file, in MB')
on conflict (key) do nothing;

-- One row per uploaded file
create table public.documents (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles(id) on delete cascade,
  course_id         uuid not null references public.courses(id) on delete cascade,
  name              text not null check (char_length(trim(name)) between 1 and 200),
  original_filename text not null,
  file_type         text not null check (file_type in ('pdf','docx','pptx')),
  file_size         bigint not null check (file_size > 0),
  storage_path      text not null unique,
  content_hash      text,
  status            text not null default 'uploaded'
                    check (status in ('uploaded','processing','ready','failed')),
  error_message     text,
  page_count        int,
  word_count        int,
  created_at        timestamptz not null default now(),
  processed_at      timestamptz
);
create index on public.documents (user_id, created_at desc);
create index on public.documents (course_id);
-- Blocks the same file being uploaded twice into the same course
create unique index documents_course_hash_unique
  on public.documents (course_id, content_hash) where content_hash is not null;

-- Extracted text, one row per PDF page, PowerPoint slide or Word section.
-- Every future question will point back to a row here (its source reference).
create table public.document_sections (
  id          uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  position    int  not null,
  kind        text not null check (kind in ('page','slide','section')),
  page_number int,
  heading     text,
  content     text not null,
  word_count  int  not null default 0,
  created_at  timestamptz not null default now(),
  unique (document_id, position)
);
create index on public.document_sections (user_id);

-- Row-level security: only the owner. Admins get no access to study material.
alter table public.documents         enable row level security;
alter table public.document_sections enable row level security;

create policy "read own documents" on public.documents
  for select to authenticated using (user_id = auth.uid());
create policy "add own documents" on public.documents
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.courses c where c.id = course_id and c.user_id = auth.uid())
  );
create policy "update own documents" on public.documents
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "delete own documents" on public.documents
  for delete to authenticated using (user_id = auth.uid());

create policy "read own sections" on public.document_sections
  for select to authenticated using (user_id = auth.uid());
create policy "add own sections" on public.document_sections
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.documents d where d.id = document_id and d.user_id = auth.uid())
  );
create policy "delete own sections" on public.document_sections
  for delete to authenticated using (user_id = auth.uid());

revoke all on public.documents, public.document_sections from anon;
revoke update on public.documents, public.document_sections from authenticated;
grant update (name, status, error_message, page_count, word_count, processed_at)
  on public.documents to authenticated;

-- Private file storage: each user can only touch files inside their own folder
insert into storage.buckets (id, name, public, file_size_limit)
values ('documents', 'documents', false, 52428800)
on conflict (id) do nothing;

create policy "users read own files" on storage.objects
  for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users upload own files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users delete own files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);