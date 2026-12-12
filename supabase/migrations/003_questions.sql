-- 003_questions.sql - IssyExam Phase 3: question bank + generation accounting.

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  generation_id uuid references public.exam_generations(id) on delete set null,
  source_section_id uuid not null references public.document_sections(id) on delete cascade,
  type text not null check (type in ('mcq','true_false','fill_gap','short_answer','theory')),
  difficulty text not null check (difficulty in ('easy','medium','hard')),
  statement text not null,
  options jsonb,
  correct_index integer,
  correct_value jsonb,
  explanation text not null default '',
  source_label text not null,
  content_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists questions_user_doc_idx on public.questions (user_id, document_id);
create index if not exists questions_generation_idx on public.questions (generation_id);
create unique index if not exists questions_dedupe_uidx
  on public.questions (user_id, document_id, content_hash);

alter table public.questions enable row level security;

drop policy if exists "read own questions" on public.questions;
create policy "read own questions" on public.questions
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "insert own questions" on public.questions;
create policy "insert own questions" on public.questions
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "insert own generations" on public.exam_generations;
create policy "insert own generations" on public.exam_generations
  for insert to authenticated with check (user_id = auth.uid());

-- Authoritative limit check + counter bump for one exam generation.
-- Server-side so no client can bypass the free-test or pass limits.
create or replace function public.record_exam_generation(p_document_id uuid, p_kind text default 'custom')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_doc public.documents%rowtype;
  v_pass public.user_access%rowtype;
  v_free_limit int;
  v_free_used int;
  v_gen_id uuid;
begin
  if v_user is null then
    return jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  end if;

  select * into v_doc
  from public.documents
  where id = p_document_id and user_id = v_user and status = 'ready';
  if v_doc.id is null then
    return jsonb_build_object('ok', false, 'reason', 'document_not_ready');
  end if;

  select * into v_pass
  from public.user_access
  where user_id = v_user and expires_at > now()
  order by created_at desc
  limit 1;

  if v_pass.id is not null then
    if v_pass.generations_used >= v_pass.generations_allowed then
      return jsonb_build_object('ok', false, 'reason', 'generation_limit');
    end if;
    update public.user_access
      set generations_used = generations_used + 1
      where id = v_pass.id;
    insert into public.exam_generations (user_id, course_id, access_id, kind)
    values (v_user, v_doc.course_id, v_pass.id, p_kind)
    returning id into v_gen_id;
  else
    select coalesce((select value::int from public.app_settings where key = 'free_tests_limit'), 5)
      into v_free_limit;
    select free_tests_used into v_free_used from public.profiles where id = v_user;
    if v_free_used >= v_free_limit then
      return jsonb_build_object('ok', false, 'reason', 'generation_limit');
    end if;
    update public.profiles set free_tests_used = free_tests_used + 1 where id = v_user;
    insert into public.exam_generations (user_id, course_id, access_id, kind)
    values (v_user, v_doc.course_id, null, p_kind)
    returning id into v_gen_id;
  end if;

  return jsonb_build_object('ok', true, 'generation_id', v_gen_id);
end;
$$;

revoke all on function public.record_exam_generation(uuid, text) from public;
grant execute on function public.record_exam_generation(uuid, text) to authenticated;