\set ON_ERROR_STOP on
\set QUIET on
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000a1','a@x.test'),('00000000-0000-0000-0000-0000000000c1','cm@x.test'),('00000000-0000-0000-0000-0000000000e9','st@x.test') on conflict do nothing;
insert into public.user_roles(user_id,role) values ('00000000-0000-0000-0000-0000000000a1','super_admin'),('00000000-0000-0000-0000-0000000000c1','content_manager') on conflict do nothing;
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000e9',false);
do $$ begin perform t.ok('student has no permissions', cardinality(public.my_permissions())=0); end $$;
select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000a1',false);
do $$ begin perform t.ok('super admin gets the * permission in one call', '*' = any(public.my_permissions())); end $$;
select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000c1',false);
do $$ begin perform t.ok('content manager gets exactly their permissions', 'content.write' = any(public.my_permissions()) and not ('payments.write' = any(public.my_permissions()))); end $$;
reset role; update public.profiles set status='suspended' where id='00000000-0000-0000-0000-0000000000c1';
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000c1',false);
do $$ begin perform t.ok('suspended staff lose all permissions', cardinality(public.my_permissions())=0); end $$;
