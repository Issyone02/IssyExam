-- 008_theory_marking.sql - Marks-based scoring, AI written marking, topic papers.

alter table public.exam_answers
  add column if not exists marks_awarded numeric(6,2),
  add column if not exists marks_max numeric(6,2),
  add column if not exists feedback jsonb,
  add column if not exists marking_status text not null default 'not_applicable';

alter table public.exam_attempts
  add column if not exists marking_status text not null default 'done';

-- Submission: objective marked instantly; written answers queued for AI marking.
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
  v_max numeric(6,2);
  v_awarded numeric(6,2);
  v_correct boolean;
  v_norm text;
  v_status text;
  v_total_marks numeric(6,2) := 0;
  v_got_marks numeric(6,2) := 0;
  v_correct_count int := 0;
  v_total_count int := 0;
  v_pending int := 0;
  v_percent numeric(5,2);
begin
  if v_user is null then
    return jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  end if;
  select * into v_attempt from public.exam_attempts
    where id = p_attempt_id and user_id = v_user for update;
  if v_attempt.id is null then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if v_attempt.status <> 'in_progress' then
    return jsonb_build_object('ok', false, 'reason', 'already_submitted',
      'status', v_attempt.status, 'percent', v_attempt.score_percent);
  end if;
  v_status := case when v_attempt.ends_at < now() then 'expired' else 'submitted' end;

  for v_rec in
    select a.question_id, a.response, q.type, q.correct_index, q.correct_value
    from public.exam_answers a
    join public.questions q on q.id = a.question_id
    where a.attempt_id = v_attempt.id
  loop
    v_total_count := v_total_count + 1;
    v_max := 1;
    if v_rec.type = 'short_answer' then
      v_max := greatest(1, coalesce(jsonb_array_length(v_rec.correct_value->'key_points'), 1));
    elsif v_rec.type = 'theory' then
      v_max := greatest(1, coalesce((v_rec.correct_value->>'marks')::numeric, 1));
    end if;
    v_total_marks := v_total_marks + v_max;
    v_correct := null;
    v_awarded := null;

    if v_rec.type in ('mcq', 'true_false', 'fill_gap') then
      begin
        if v_rec.response is null then
          v_correct := false;
        elsif v_rec.type = 'mcq' then
          v_correct := (v_rec.response->>'selectedIndex')::int = v_rec.correct_index;
        elsif v_rec.type = 'true_false' then
          v_correct := (v_rec.response->>'answer')::boolean = (v_rec.correct_value->>'answer')::boolean;
        else
          v_norm := btrim(regexp_replace(lower(coalesce(v_rec.response->>'text','')), '[^a-z0-9]+', ' ', 'g'));
          v_correct := v_norm <> '' and exists (
            select 1 from jsonb_array_elements_text(coalesce(v_rec.correct_value->'accepted','[]'::jsonb)) t(acc)
            where btrim(regexp_replace(lower(t.acc), '[^a-z0-9]+', ' ', 'g')) = v_norm
          );
        end if;
      exception when others then
        v_correct := false;
      end;
      v_awarded := case when v_correct then v_max else 0 end;
      v_got_marks := v_got_marks + v_awarded;
      if v_correct then v_correct_count := v_correct_count + 1; end if;
      update public.exam_answers
        set is_correct = v_correct, marks_awarded = v_awarded, marks_max = v_max,
            marking_status = 'not_applicable', feedback = null
        where attempt_id = v_attempt.id and question_id = v_rec.question_id;
    else
      if v_rec.response is null or btrim(coalesce(v_rec.response->>'text','')) = '' then
        update public.exam_answers
          set is_correct = false, marks_awarded = 0, marks_max = v_max,
              marking_status = 'skipped', feedback = null
          where attempt_id = v_attempt.id and question_id = v_rec.question_id;
      else
        update public.exam_answers
          set is_correct = null, marks_awarded = null, marks_max = v_max,
              marking_status = 'pending', feedback = null
          where attempt_id = v_attempt.id and question_id = v_rec.question_id;
        v_pending := v_pending + 1;
      end if;
    end if;
  end loop;

  v_percent := case when v_total_marks > 0 then round(v_got_marks / v_total_marks * 10000) / 100 else 0 end;
  update public.exam_attempts
    set status = v_status, submitted_at = now(),
        correct_count = v_correct_count, total_count = v_total_count,
        score_percent = v_percent,
        marking_status = case when v_pending > 0 then 'pending' else 'done' end
    where id = v_attempt.id;

  return jsonb_build_object('ok', true, 'status', v_status, 'correct', v_correct_count,
    'total', v_total_count, 'percent', v_percent, 'written_pending', v_pending);
end;
$$;

-- Applies AI marks for written answers and recomputes the final marks-based score.
create or replace function public.apply_written_marks(p_attempt_id uuid, p_results jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_attempt public.exam_attempts%rowtype;
  v_item jsonb;
  v_qid uuid;
  v_max numeric(6,2);
  v_awarded numeric(6,2);
  v_total_marks numeric(6,2);
  v_got numeric(6,2);
  v_correct int;
  v_total int;
  v_remaining int;
begin
  if v_user is null then return jsonb_build_object('ok', false, 'reason', 'not_authenticated'); end if;
  select * into v_attempt from public.exam_attempts where id = p_attempt_id and user_id = v_user;
  if v_attempt.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;

  for v_item in select * from jsonb_array_elements(coalesce(p_results, '[]'::jsonb)) loop
    v_qid := (v_item->>'question_id')::uuid;
    select marks_max into v_max from public.exam_answers
      where attempt_id = p_attempt_id and question_id = v_qid;
    if v_max is null then continue; end if;
    v_awarded := least(v_max, greatest(0, coalesce((v_item->>'marks_awarded')::numeric, 0)));
    update public.exam_answers
      set marks_awarded = v_awarded,
          is_correct = (v_awarded >= v_max),
          feedback = v_item->'feedback',
          marking_status = 'done'
      where attempt_id = p_attempt_id and question_id = v_qid
        and marking_status in ('pending', 'failed');
  end loop;

  select coalesce(sum(marks_max),0), coalesce(sum(marks_awarded),0), count(*),
         count(*) filter (where is_correct)
    into v_total_marks, v_got, v_total, v_correct
    from public.exam_answers where attempt_id = p_attempt_id;
  select count(*) into v_remaining from public.exam_answers
    where attempt_id = p_attempt_id and marking_status in ('pending','failed');

  update public.exam_attempts
    set score_percent = case when v_total_marks > 0 then round(v_got / v_total_marks * 10000)/100 else 0 end,
        correct_count = v_correct, total_count = v_total,
        marking_status = case when v_remaining > 0 then 'partial' else 'done' end
    where id = p_attempt_id;

  return jsonb_build_object('ok', true, 'remaining', v_remaining);
end;
$$;

-- Topic-targeted papers: same sampler, optionally restricted to one source section.
create or replace function public.start_exam_attempt(
  p_document_id uuid, p_count int, p_duration_minutes int, p_section_id uuid default null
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

revoke all on function public.apply_written_marks(uuid, jsonb) from public;
grant execute on function public.apply_written_marks(uuid, jsonb) to authenticated;