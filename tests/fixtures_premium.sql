\set QUIET on
-- a published premium lesson with one word, then flip the premium switch
insert into public.courses(code,title) values ('P-COURSE','P') on conflict do nothing;
insert into public.chapters(content_key, course_id, number, title_zh, title_en, status, access_type) values ('prem-x', (select id from public.courses where code='P-COURSE'), 77, '付', 'Paid', 'published', 'premium') on conflict do nothing;
insert into public.vocabulary(chapter_id, content_key, word, pinyin, meaning_en) values ((select id from public.chapters where content_key='prem-x'), 'w1', '付', 'fù', 'pay') on conflict do nothing;
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000d6',false);
do $$ begin
  perform t.ok('premium lesson is locked without a subscription', (select count(*) from public.vocabulary where content_key='w1')=0);
end $$;
reset role;
update public.platform_settings set value='false' where key='premium_enabled';
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000d6',false);
do $$ begin
  perform t.ok('premium switched off: premium lesson opens for everyone', (select count(*) from public.vocabulary where content_key='w1')=1 and public.has_premium());
  perform t.ok('premium switched off: new payments are refused', t.err($q$select public.submit_manual_payment((select id from public.subscription_plans where code='monthly'),'x','REF-5555','a',current_date,'','00000000-0000-0000-0000-0000000000d6/p.png')$q$)='P0001');
end $$;
reset role;
update public.platform_settings set value='true' where key='premium_enabled';
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000d6',false);
do $$ begin perform t.ok('premium switched back on: locked again', (select count(*) from public.vocabulary where content_key='w1')=0); end $$;
