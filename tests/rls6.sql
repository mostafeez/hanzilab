\set ON_ERROR_STOP on
\set QUIET on
create or replace function t.err(q text) returns text language plpgsql as $$ begin execute q; return 'none'; exception when others then return sqlstate; end $$;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000a1','a@x.test') on conflict do nothing;
insert into public.user_roles(user_id,role) values ('00000000-0000-0000-0000-0000000000a1','super_admin') on conflict do nothing;
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000a1',false);
select public.import_chapter('{"course":{"code":"HSK-3.0-L4","title":"HSK"},"chapter":{"id":"g1","number":9,"title_zh":"测","title_en":"T"},
 "dialogues":[{"id":"d1","title":"D","lines":[{"id":"l1","speaker":"玛丽","gender":"female","chinese":"你好"},{"id":"l2","speaker":"A","chinese":"你好"}]}]}'::jsonb, false, true) \gset
do $$ begin
  perform t.ok('line gender stored from JSON', (select gender from public.passage_lines where content_key='l1')='female' and (select gender from public.passage_lines where content_key='l2') is null);
  perform t.ok('invalid gender rejected', t.err($q$select public.import_chapter('{"course":{"code":"HSK-3.0-L4","title":"HSK"},"chapter":{"id":"g1","number":9,"title_zh":"测","title_en":"T"},"dialogues":[{"id":"d1","title":"D","lines":[{"id":"l1","gender":"robot","chinese":"x"}]}]}'::jsonb,false,true)$q$)='23514');
end $$;

select public.import_chapter('{"course":{"code":"HSK-3.0-L4","title":"HSK"},"chapter":{"id":"g2","number":10,"title_zh":"测","title_en":"T","access_type":"free"},
 "exercises":[{"id":"mb","type":"fill_blank","question":"Choose: a, b, c","options":["1. __ x","2. __ y"],"correct_answer":["a","b"],"explanation":"e"}]}'::jsonb, true, true) \gset
reset role;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000f2','m@x.test') on conflict do nothing;
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000f2',false);
do $$ declare e uuid; begin
  select id into e from public.exercises where content_key='mb';
  perform t.ok('multi-blank list answer accepted', (public.check_exercise(e,'["a","b"]'::jsonb)->>'correct')='true');
  perform t.ok('multi-blank wrong answer rejected', (public.check_exercise(e,'["a","c"]'::jsonb)->>'correct')='false');
end $$;
