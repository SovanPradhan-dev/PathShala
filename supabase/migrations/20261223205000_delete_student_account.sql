create or replace function public.delete_student_account(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only administrators can delete student accounts.';
  end if;
  if exists (
    select 1 from public.profiles
    where id = target_user_id and role = 'admin'
  ) then
    raise exception 'Administrator accounts cannot be deleted here.';
  end if;
  delete from public.profiles where id = target_user_id;
  delete from auth.users where id = target_user_id;
end;
$$;

revoke all on function public.delete_student_account(uuid) from public;
grant execute on function public.delete_student_account(uuid) to authenticated;

notify pgrst, 'reload schema';
