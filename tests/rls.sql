\set ON_ERROR_STOP on
\set QUIET on
\set p1 `cat /home/claude/hanzilab/tests/fixtures/ch01.json`
\set p2 `cat /home/claude/hanzilab/tests/fixtures/ch02.json`
create schema t;
create function t.ok(n text, c boolean) returns void language plpgsql as $$ begin if c then raise notice 'PASS %', n; else raise exception 'FAIL %', n; end if; end $$;
grant usage on schema t to anon, authenticated; grant execute on all functions in schema t to anon, authenticated;
insert into auth.users(id,email) values
 ('00000000-0000-0000-0000-0000000000a1','admin@x.test'),('00000000-0000-0000-0000-0000000000c1','cm@x.test'),
 ('00000000-0000-0000-0000-0000000000b1','s1@x.test'),('00000000-0000-0000-0000-0000000000b2','s2@x.test');
insert into public.user_roles(user_id,role) values ('00000000-0000-0000-0000-0000000000a1','super_admin'),('00000000-0000-0000-0000-0000000000c1','content_manager');

-- content manager: can import draft, cannot publish
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000c1',false);
select public.import_chapter(:'p1'::jsonb, false, false) \gset
do $$ begin perform t.ok('content manager imports draft', (select count(*) from public.vocabulary)=1); end $$;
do $$ declare e text; begin begin perform public.import_chapter('{"chapter":{"id":"x"}}'::jsonb, true, false); e:='none'; exception when others then e:=sqlstate; end;
  perform t.ok('content manager cannot publish', e='42501'); end $$;
reset role;

-- super admin publishes ch01 + ch02, overwrite protection, versions
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000a1',false);
select public.import_chapter(:'p1'::jsonb, true, false) \gset
select public.import_chapter(:'p2'::jsonb, true, false) \gset
do $$ declare e text; begin begin perform public.import_chapter((select payload from public.chapter_versions limit 1), true, false); e:='none'; exception when others then e:=sqlstate; end;
  perform t.ok('re-import of published chapter needs confirmation', e='P0001'); end $$;
select public.import_chapter(:'p1'::jsonb, true, true) \gset
do $$ begin perform t.ok('confirmed overwrite keeps one vocab row (stable IDs)', (select count(*) from public.vocabulary v join public.chapters c on c.id=v.chapter_id where c.content_key='hsk4-ch01')=1);
  perform t.ok('versions recorded', (select max(version) from public.chapter_versions v join public.chapters c on c.id=v.chapter_id where c.content_key='hsk4-ch01')=3);
  perform t.ok('audit log written', (select count(*) from public.admin_audit_logs)>=4); end $$;
reset role;

-- student 1
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000b1',false);
do $$ declare e text; ex uuid; ch1 uuid; ch2 uuid; r jsonb; begin
  perform t.ok('student sees 2 published chapter cards', (select count(*) from public.chapters)=2);
  perform t.ok('student sees free-chapter vocab only', (select count(*) from public.vocabulary)=1);
  perform t.ok('student cannot read answer keys', (select count(*) from public.exercise_keys)=0);
  perform t.ok('student cannot read versions or audit logs', (select count(*) from public.chapter_versions)=0 and (select count(*) from public.admin_audit_logs)=0);
  select id into ch1 from public.chapters where content_key='hsk4-ch01'; select id into ch2 from public.chapters where content_key='hsk4-ch02';
  select id into ex from public.exercises where chapter_id=ch1;
  r := public.complete_chapter(ch1); perform t.ok('cannot complete before answering', (r->>'completed')='false');
  r := public.check_exercise(ex, '"teacher"'::jsonb); perform t.ok('wrong answer scored 0 server-side', (r->>'correct')='false');
  r := public.complete_chapter(ch1); perform t.ok('wrong score still blocks completion', (r->>'completed')='false');
  r := public.check_exercise(ex, '"example"'::jsonb); perform t.ok('right answer scored', (r->>'correct')='true');
  r := public.complete_chapter(ch1); perform t.ok('completes after passing score', (r->>'completed')='true');
  begin insert into public.learning_progress(user_id,chapter_id,status) values (auth.uid(), ch2, 'completed'); e:='none'; exception when others then e:=sqlstate; end;
  perform t.ok('cannot self-mark completed', e='42501');
  begin insert into public.user_roles(user_id,role) values (auth.uid(),'admin'); e:='none'; exception when others then e:=sqlstate; end;
  perform t.ok('cannot self-promote', e='42501');
  begin update public.profiles set status='active' where id=auth.uid(); e:='none'; exception when others then e:=sqlstate; end;
  perform t.ok('cannot edit own account status', e='42501');
  begin perform public.import_chapter('{"chapter":{"id":"x"}}'::jsonb,false,false); e:='none'; exception when others then e:=sqlstate; end;
  perform t.ok('student cannot import', e='42501');
  begin perform public.check_exercise((select id from public.exercises limit 1), '"x"'); e:='ok'; exception when others then e:=sqlstate; end;
  insert into public.vocabulary_bookmarks(user_id,vocabulary_id) select auth.uid(), id from public.vocabulary;
  insert into public.vocabulary_notes(user_id,vocabulary_id,note) select auth.uid(), id, 'my private note' from public.vocabulary;
  perform t.ok('student bookmarks and notes saved', (select count(*) from public.vocabulary_notes)=1);
end $$;
reset role;

-- student 2 isolation
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000b2',false);
do $$ declare e text; begin
  perform t.ok('student 2 cannot see student 1 notes/bookmarks/progress/attempts',
    (select count(*) from public.vocabulary_notes)=0 and (select count(*) from public.vocabulary_bookmarks)=0
    and (select count(*) from public.learning_progress)=0 and (select count(*) from public.exercise_attempts)=0);
  perform t.ok('student 2 cannot see other profiles', (select count(*) from public.profiles)=1);
  begin insert into public.vocabulary_bookmarks(user_id,vocabulary_id) select '00000000-0000-0000-0000-0000000000b1', id from public.vocabulary; e:='none'; exception when others then e:=sqlstate; end;
  perform t.ok('cannot write rows as another user', e='42501');
end $$;
reset role;

-- entitlement unlocks premium; revoked by expiry
insert into public.user_entitlements(user_id,scope,source) values ('00000000-0000-0000-0000-0000000000b2','all_premium','test');
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000b2',false);
do $$ begin perform t.ok('entitlement unlocks premium vocab', (select count(*) from public.vocabulary)=2); end $$;
reset role;
update public.user_entitlements set expires_at = now() - interval '1 day';
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000b2',false);
do $$ begin perform t.ok('expired entitlement locks premium again', (select count(*) from public.vocabulary)=1); end $$;
reset role;

-- suspended account
update public.profiles set status='suspended' where id='00000000-0000-0000-0000-0000000000b1';
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000b1',false);
do $$ declare e text; begin begin perform public.check_exercise((select id from public.exercises limit 1), '"example"'); e:='none'; exception when others then e:=sqlstate; end;
  perform t.ok('suspended user blocked from server actions', e='42501'); end $$;
reset role;

-- anonymous visitor
set role anon; select set_config('request.jwt.sub','',false);
do $$ declare e text; begin
  perform t.ok('anon sees chapter cards and free vocab only', (select count(*) from public.chapters)=2 and (select count(*) from public.vocabulary)=1);
  begin perform count(*) from public.profiles; e:='none'; exception when others then e:=sqlstate; end;
  perform t.ok('anon cannot read profiles', e='42501');
  begin perform count(*) from public.exercise_keys; e:='none'; exception when others then e:=sqlstate; end;
  perform t.ok('anon cannot read answer keys', e='42501');
end $$;
