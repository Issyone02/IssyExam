-- 007_account.sql - Profile editing permission + self-service account deletion.

drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Permanently erases the logged-in user's entire footprint (NDPA right to
-- erasure). Security definer so it can clean storage and the auth record.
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

  -- Stored files.
  delete from storage.objects where owner = v_user;

  -- Redeemed codes stay consumed (anti-abuse) but lose the personal link.
  update public.access_codes
    set redeemed_by = null,
        status = case when status = 'redeemed' then 'revoked' else status end
    where redeemed_by = v_user;

  -- Everything academic, in dependency order.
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

  -- Finally the auth record itself (clears sessions and credentials).
  delete from auth.users where id = v_user;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;