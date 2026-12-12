-- 005_submit.sql - Server-side submission + deterministic objective marking.
-- Grading lives inside a security definer function so scores can never be
-- written by client code or blocked by missing update policies.

create or replace function public.submit_exam_attempt(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_attempt public.exam_attempts%rowtype;
  v_rec record;
  v_correct int := 0;
  v_total int := 0;
  v_graded boolean;
  v_norm text;
  v_status text;
  v_percent numeric(5, 2);
begin
  if v_user is null then
    return jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  end if;

  select * into v_attempt
  from public.exam_attempts
  where id = p_attempt_id and user_id = v_user
  for update;
  if v_attempt.id is null then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if v_attempt.status <> 'in_progress' then
    return jsonb_build_object('ok', false, 'reason', 'already_submitted',
      'status', v_attempt.status,
      'correct', v_attempt.correct_count,
      'total', v_attempt.total_count,
      'percent', v_attempt.score_percent);
  end if;

  v_status := case when v_attempt.ends_at < now() then 'expired' else 'submitted' end;

  for v_rec in
    select a.question_id, a.response, q.type, q.correct_index, q.correct_value
    from public.exam_answers a
    join public.questions q on q.id = a.question_id
    where a.attempt_id = v_attempt.id
  loop
    v_total := v_total + 1;
    v_graded := null;
    begin
      if v_rec.response is not null then
        if v_rec.type = 'mcq' then
          v_graded := (v_rec.response->>'selectedIndex')::int = v_rec.correct_index;
        elsif v_rec.type = 'true_false' then
          v_graded := (v_rec.response->>'answer')::boolean = (v_rec.correct_value->>'answer')::boolean;
        elsif v_rec.type = 'fill_gap' then
          v_norm := btrim(regexp_replace(lower(coalesce(v_rec.response->>'text', '')), '[^a-z0-9]+', ' ', 'g'));
          if v_norm <> '' and exists (
            select 1
            from jsonb_array_elements_text(coalesce(v_rec.correct_value->'accepted', '[]'::jsonb)) as t(acc)
            where btrim(regexp_replace(lower(t.acc), '[^a-z0-9]+', ' ', 'g')) = v_norm
          ) then
            v_graded := true;
          else
            v_graded := false;
          end if;
        end if;
      end if;
    exception when others then
      v_graded := false;
    end;

    if v_graded is true then
      v_correct := v_correct + 1;
    end if;
    if v_graded is not null then
      update public.exam_answers
      set is_correct = v_graded
      where attempt_id = v_attempt.id and question_id = v_rec.question_id;
    end if;
  end loop;

  v_percent := case when v_total > 0
    then round((v_correct::numeric / v_total) * 10000) / 100
    else 0 end;

  update public.exam_attempts
  set status = v_status,
      submitted_at = now(),
      correct_count = v_correct,
      total_count = v_total,
      score_percent = v_percent
  where id = v_attempt.id;

  return jsonb_build_object('ok', true, 'status', v_status,
    'correct', v_correct, 'total', v_total, 'percent', v_percent);
end;
$$;

revoke all on function public.submit_exam_attempt(uuid) from public;
grant execute on function public.submit_exam_attempt(uuid) to authenticated;