-- 011_fix_delete.sql - Harden self-service deletion.
-- The cleanup function no longer touches auth.users (that's done via the Admin
-- API in a server route). It only erases application + storage data.

create or replace function public.delete_own_account()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    return jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  end if;

  -- Stored files (owner is stored as text).
  delete from storage.objects where owner = v_user::text;

  -- Redeemed codes lose the personal link but stay consumed.
  update public.access_codes
    set redeemed_by = null,
        status = case when status = 'redeemed' then 'revoked' else status end
    where redeemed_by = v_user;

  -- Academic data, in dependency order.
  delete from public.exam_answers
    where attempt_id in (select id from public.exam_attempts where user_id = v_user);
  delete from public.exam_attempts where user_id = v_user;
  delete from public.questions where user_id = v_user;
  delete from public.document_sections where user_id = v_user;
  delete from public.documents where user_id = v_user;
  delete from public.courses where user_id = v_user;
  delete from public.exam_generations where user_id = v_user;
  delete from public.user_access where user_id = v_user;
  delete from public.profiles where id = v_user;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;