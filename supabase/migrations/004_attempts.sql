-- 004_attempts.sql - IssyExam Phase 4: timed exam attempts + answer persistence.

create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  question_ids jsonb not null,
  duration_minutes int not null,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  submitted_at timestamptz,
  status text not null default 'in_progress'
    check (status in ('in_progress', 'submitted', 'expired')),
  correct_count int,
  total_count int,
  score_percent numeric(5, 2),
  created_at timestamptz not null default now()
);

create table if not exists public.exam_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.exam_attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  response jsonb,
  flagged boolean not null default false,
  is_correct boolean,
  saved_at timestamptz not null default now(),
  unique (attempt_id, question_id)
);

create index if not exists exam_attempts_user_idx on public.exam_attempts (user_id, created_at desc);
create index if not exists exam_answers_attempt_idx on public.exam_answers (attempt_id);

alter table public.exam_attempts enable row level security;
alter table public.exam_answers enable row level security;

drop policy if exists "read own attempts" on public.exam_attempts;
create policy "read own attempts" on public.exam_attempts
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "read own answers" on public.exam_answers;
create policy "read own answers" on public.exam_answers
  for select to authenticated using (
    exists (select 1 from public.exam_attempts t where t.id = attempt_id and t.user_id = auth.uid())
  );

-- Starts an attempt: samples questions randomly from the student's bank for
-- that document and stamps the server-side deadline. Retakes are free.
create or replace function public.start_exam_attempt(
  p_document_id uuid, p_count int, p_duration_minutes int
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_ids uuid[];
  v_attempt uuid;
  v_course uuid;
begin
  if v_user is null then
    return jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  end if;
  select array(
    select id from public.questions
    where user_id = v_user and document_id = p_document_id
    order by random()
    limit greatest(1, least(coalesce(p_count, 10), 100))
  ) into v_ids;
  if v_ids is null or array_length(v_ids, 1) is null then
    return jsonb_build_object('ok', false, 'reason', 'no_questions');
  end if;
  select course_id into v_course
  from public.documents where id = p_document_id and user_id = v_user;
  insert into public.exam_attempts
    (user_id, document_id, course_id, question_ids, duration_minutes, ends_at, total_count)
  values
    (v_user, p_document_id, v_course, to_jsonb(v_ids),
     greatest(1, p_duration_minutes),
     now() + make_interval(mins => greatest(1, p_duration_minutes)),
     array_length(v_ids, 1))
  returning id into v_attempt;
  insert into public.exam_answers (attempt_id, question_id)
  select v_attempt, unnest(v_ids);
  return jsonb_build_object('ok', true, 'attempt_id', v_attempt);
end;
$$;

-- Autosaves one answer while the attempt is still live (2-minute grace).
create or replace function public.save_exam_answer(
  p_attempt_id uuid, p_question_id uuid, p_response jsonb, p_flagged boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then return jsonb_build_object('ok', false); end if;
  update public.exam_answers a
  set response = p_response, flagged = coalesce(p_flagged, false), saved_at = now()
  from public.exam_attempts t
  where a.attempt_id = t.id
    and t.id = p_attempt_id
    and t.user_id = v_user
    and t.status = 'in_progress'
    and t.ends_at > now() - interval '2 minutes'
    and a.question_id = p_question_id;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.start_exam_attempt(uuid, int, int) from public;
grant execute on function public.start_exam_attempt(uuid, int, int) to authenticated;
revoke all on function public.save_exam_answer(uuid, uuid, jsonb, boolean) from public;
grant execute on function public.save_exam_answer(uuid, uuid, jsonb, boolean) to authenticated;