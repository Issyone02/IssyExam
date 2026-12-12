-- 010_type_filter.sql - Allow sitting exams filtered by question type.
-- Drop the previous signature first to avoid the overload ambiguity again.

drop function if exists public.start_exam_attempt(uuid, int, int, uuid);

create or replace function public.start_exam_attempt(
  p_document_id uuid,
  p_count int,
  p_duration_minutes int,
  p_section_id uuid default null,
  p_types text[] default null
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
  if v_user is null then return jsonb_build_object('ok', false, 'reason', 'not_authenticated'); end if;
  select array(
    select id from public.questions
    where user_id = v_user and document_id = p_document_id
      and (p_section_id is null or source_section_id = p_section_id)
      and (p_types is null or type = any(p_types))
    order by random()
    limit greatest(1, least(coalesce(p_count, 10), 100))
  ) into v_ids;
  if v_ids is null or array_length(v_ids, 1) is null then
    return jsonb_build_object('ok', false, 'reason', 'no_questions');
  end if;
  select course_id into v_course from public.documents where id = p_document_id and user_id = v_user;
  insert into public.exam_attempts
    (user_id, document_id, course_id, question_ids, duration_minutes, ends_at, total_count)
  values
    (v_user, p_document_id, v_course, to_jsonb(v_ids), greatest(1, p_duration_minutes),
     now() + make_interval(mins => greatest(1, p_duration_minutes)), array_length(v_ids, 1))
  returning id into v_attempt;
  insert into public.exam_answers (attempt_id, question_id) select v_attempt, unnest(v_ids);
  return jsonb_build_object('ok', true, 'attempt_id', v_attempt);
end;
$$;

revoke all on function public.start_exam_attempt(uuid, int, int, uuid, text[]) from public;
grant execute on function public.start_exam_attempt(uuid, int, int, uuid, text[]) to authenticated;

notify pgrst, 'reload schema';