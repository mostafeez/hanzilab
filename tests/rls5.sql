\set ON_ERROR_STOP on
\set QUIET on
create or replace function t.err(q text) returns text language plpgsql as $$ begin execute q; return 'none'; exception when others then return sqlstate; end $$;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000e1','ann@x.test'),('00000000-0000-0000-0000-0000000000e2','bob@x.test');
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000e1',false);
do $$ declare f uuid; begin
  insert into public.note_folders(user_id,name) values (auth.uid(),'Grammar') returning id into f;
  insert into public.user_notes(user_id,folder_id,title,body) values (auth.uid(),f,'t','b');
  perform t.ok('student can keep notes in folders', (select count(*) from public.user_notes)=1);
  perform t.ok('student cannot read admin directory', t.err('select * from public.admin_list_users()')='42501');
  perform t.ok('student cannot read site stats', t.err('select public.site_stats()')='42501');
  perform t.ok('student cannot read raw page views', t.err('select count(*) from public.page_views')='42501');
  perform t.ok('student cannot change own theme to an invalid value', t.err($q$update public.profiles set theme='neon' where id=auth.uid()$q$)='23514');
  update public.profiles set theme='dark' where id=auth.uid(); perform t.ok('student can change own theme', (select theme from public.profiles where id=auth.uid())='dark');
  perform t.ok('student cannot change own status', t.err($q$update public.profiles set status='active' where id=auth.uid()$q$)='42501');
end $$;
select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000e2',false);
do $$ begin
  perform t.ok('notes are private between students', (select count(*) from public.user_notes)=0 and (select count(*) from public.note_folders)=0);
  perform t.ok('cannot file a note in someone elses folder', t.err($q$insert into public.user_notes(user_id,folder_id,title) values (auth.uid(),(select 1),'x')$q$) <> 'none');
  perform public.log_visit('/lessons'); perform public.log_visit('/control-center/x'); perform public.log_visit('javascript:x');
end $$;
reset role;
do $$ begin perform t.ok('only valid public paths are logged', (select count(*) from public.page_views)=1); end $$;
set role anon; select set_config('request.jwt.sub','',false); select public.log_visit('/');
reset role;
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000a1',false);
do $$ declare s jsonb; n int; begin
  s := public.site_stats(); perform t.ok('staff reads site stats', (s->>'users_total')::int >= 3 and jsonb_array_length(s->'views_14d')=14);
  perform t.ok('visits counted incl. anonymous', (s->>'views_30d')::int = 2 and (s->>'active_30d')::int = 1);
  select count(*) into n from public.admin_list_users('ann@x'); perform t.ok('directory search by email', n=1);
  select count(*) into n from public.admin_list_users((select 'HL-' || lpad(student_no::text,5,'0') from public.profiles where id='00000000-0000-0000-0000-0000000000e2')); perform t.ok('directory search by user ID', n=1);
  select count(*) into n from public.admin_list_users(null,null,'super_admin'); perform t.ok('directory filter by role', n=1);
  perform public.admin_update_user('00000000-0000-0000-0000-0000000000e2','Bob B','suspended','China');
  perform t.ok('staff can edit a user', (select display_name from public.profiles where id='00000000-0000-0000-0000-0000000000e2')='Bob B');
  select count(*) into n from public.admin_list_users(null,'suspended'); perform t.ok('directory filter by status', n>=1 and not exists (select 1 from public.admin_list_users(null,'suspended') x where x.status <> 'suspended'));
  perform t.ok('staff cannot suspend self', t.err($q$select public.admin_update_user(auth.uid(),'x','suspended','')$q$)='P0001');
end $$;
