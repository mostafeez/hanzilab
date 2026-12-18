-- HanziLab 0008: one-call permission lookup (faster admin pages) and Realtime for live support chat and notifications.
create function public.my_permissions() returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct rp.permission), '{}') from public.user_roles ur join public.role_permissions rp on rp.role = ur.role
  where ur.user_id = auth.uid() and exists (select 1 from public.profiles where id = auth.uid() and status = 'active')
$$;
revoke all on function public.my_permissions() from public, anon, authenticated; grant execute on function public.my_permissions() to authenticated;
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.support_messages; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.support_conversations; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.notifications; exception when duplicate_object then null; end;
  end if;
end $$;
