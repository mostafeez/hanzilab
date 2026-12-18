\set ON_ERROR_STOP on
\set QUIET on
\set p1 `cat /home/claude/hanzilab/examples/chapter-template.json`
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000a1','a@x.test'),('00000000-0000-0000-0000-0000000000f1','f@x.test') on conflict do nothing;
insert into public.user_roles(user_id,role) values ('00000000-0000-0000-0000-0000000000a1','super_admin') on conflict do nothing;
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000a1',false);
select public.import_chapter(:'p1'::jsonb, true, true) \gset
select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000f1',false);
do $$ declare r jsonb; e uuid; begin
  select id into e from public.exercises where content_key='exercise-02'; r := public.check_exercise(e, '["这","是","示例"]'::jsonb);
  if (r->>'correct')<>'true' then raise exception 'FAIL sentence_order correct'; end if;
  r := public.check_exercise(e, '["是","这","示例"]'::jsonb); if (r->>'correct')<>'false' then raise exception 'FAIL sentence_order wrong'; end if;
  raise notice 'PASS sentence_order graded server-side';
  select id into e from public.exercises where content_key='exercise-03'; r := public.check_exercise(e, '{"你好":"hello","示例":"example"}'::jsonb);
  if (r->>'correct')<>'true' then raise exception 'FAIL matching correct (key order must not matter)'; end if;
  r := public.check_exercise(e, '{"你好":"example","示例":"hello"}'::jsonb); if (r->>'correct')<>'false' then raise exception 'FAIL matching wrong'; end if;
  raise notice 'PASS matching graded server-side, key order ignored';
  if (select config from public.exercises where id=e) -> 'pairs' is null then raise exception 'FAIL pairs not stored'; end if;
  raise notice 'PASS matching pairs stored for display';
  if (select count(*) from public.exercise_keys)<>0 then raise exception 'FAIL keys visible'; end if;
  raise notice 'PASS answer keys still hidden';
end $$;
