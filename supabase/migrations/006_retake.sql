-- 006_retake.sql - Retake the same question set as a fresh timed attempt.
-- Retakes never consume generations: the questions already exist.

create or replace function public.retake_exam_attempt(p_attempt_id uuid, p_duration_minutes int default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_src public.exam_attempts%rowtype;
  v_open public.exam_attempts%rowtype;
  v_new uuid;
  v_mins int;
begin
  if v_user is null then
    return jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  end if;
  select * into v_src
  from public.exam_attempts
  where id = p_attempt_id and user_id = v_user;
  if v_src.id is null then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  -- If the same paper is still open, resume it instead of creating a twin.
  select * into v_open
  from public.exam_attempts
  where user_id = v_user
    and status = 'in_progress'
    and question_ids = v_src.question_ids
  limit 1;
  if v_open.id is not null then
    return jsonb_build_object('ok', true, 'attempt_id', v_open.id, 'resumed', true);
  end if;

  v_mins := coalesce(p_duration_minutes, v_src.duration_minutes);
  insert into public.exam_attempts
    (user_id, document_id, course_id, question_ids, duration_minutes, ends_at, total_count)
  values
    (v_user, v_src.document_id, v_src.course_id, v_src.question_ids, v_mins,
     now() + make_interval(mins => greatest(1, v_mins)),
     v_src.total_count)
  returning id into v_new;

  insert into public.exam_answers (attempt_id, question_id)
  select v_new, question_id
  from public.exam_answers
  where attempt_id = v_src.id;

  return jsonb_build_object('ok', true, 'attempt_id', v_new, 'resumed', false);
end;
$$;

revoke all on function public.retake_exam_attempt(uuid, int) from public;
grant execute on function public.retake_exam_attempt(uuid, int) to authenticated;