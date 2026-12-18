\set ON_ERROR_STOP on
\set QUIET on
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000d3','s3@x.test'),('00000000-0000-0000-0000-0000000000d4','s4@x.test');
create function t.err(q text) returns text language plpgsql as $$ begin execute q; return 'none'; exception when others then return sqlstate; end $$;
grant execute on function t.err(text) to authenticated;
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000a1',false);
update public.subscription_plans set price_cents=999 where code='monthly';
select id as plan from public.subscription_plans where code='monthly' \gset
select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000d3',false);
select public.submit_manual_payment(:'plan', 'bank', 'TXN-0001', 'acct', current_date, '', '00000000-0000-0000-0000-0000000000d3/p.png') as pay \gset
do $$ begin
  perform t.ok('payment amount comes from the plan', (select amount_cents from public.payments)=999 and (select status from public.payments)='pending');
  perform t.ok('duplicate reference rejected', t.err($q$select public.submit_manual_payment((select id from public.subscription_plans where code='monthly'),'bank','TXN-0001','a',current_date,'','00000000-0000-0000-0000-0000000000d3/p2.png')$q$)='23505');
  perform t.ok('student cannot insert payment directly', t.err($q$insert into public.payments(user_id,plan_id,amount_cents,currency,method,reference,status) values (auth.uid(),(select id from public.subscription_plans where code='monthly'),0,'USD','x','zzzz','approved')$q$)='42501');
  perform t.ok('student cannot review payments', t.err($q$select public.review_payment((select id from public.payments limit 1),'approve')$q$)='42501');
  perform t.ok('student cannot send notifications', t.err($q$select public.send_notification('all','x','y')$q$)='42501');
  perform t.ok('student cannot create announcements', t.err($q$insert into public.announcements(title,body) values ('a','b')$q$)='42501');
end $$;
select open_id from (select public.open_conversation('Help me','I cannot log in') as open_id) s \gset
select set_config('app.conv', :'open_id', false);
select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000d4',false);
do $$ begin
  perform t.ok('other student cannot see payments', (select count(*) from public.payments)=0);
  perform t.ok('other student cannot see support chats', (select count(*) from public.support_conversations)=0 and (select count(*) from public.support_messages)=0);
  perform t.ok('other student cannot post into a chat', t.err($q$select public.send_support_message(current_setting('app.conv')::uuid,'hi')$q$)='42501');
end $$;
reset role;
select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000a1',false);
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000a1',false);
select public.review_payment(:'pay','approve','ok') \gset
do $$ begin
  perform t.ok('approval creates a premium entitlement', (select count(*) from public.user_entitlements where source = 'payment:' || (select id from public.payments))=1);
  perform t.ok('approving twice fails', t.err($q$select public.review_payment((select id from public.payments limit 1),'approve')$q$)='P0001');
  perform t.ok('staff can read the payment', (select count(*) from public.payments)=1);
end $$;
select public.send_support_message(:'open_id','Try resetting your password') \gset
select public.send_notification('all','Welcome','Hello everyone') \gset
select public.send_notification('premium','Premium only','Thanks') as n \gset
select set_config('app.n', :'n', false);
do $$ begin perform t.ok('premium audience reaches only premium users', current_setting('app.n')::int = 1); end $$;
reset role;
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000d3',false);
do $$ begin
  perform t.ok('student sees staff reply and unread count', (select count(*) from public.support_messages where is_staff)=1 and (select user_unread from public.support_conversations)=1);
  perform public.mark_conversation_read((select id from public.support_conversations limit 1));
  perform t.ok('mark read clears unread', (select user_unread from public.support_conversations)=0);
  perform t.ok('student receives own notifications only', (select count(*) from public.notifications)>=2 and (select count(*) from public.notifications where user_id<>auth.uid())=0);
  perform t.ok('premium user has premium access', public.has_premium());
end $$;
reset role;
-- exams
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000a1',false);
select public.import_exam('{"id":"mock1","title":"Mock 1","duration_minutes":30,"pass_pct":50,"access_type":"free","questions":[
 {"id":"q1","type":"multiple_choice","prompt":"2+2?","options":["3","4"],"correct_answer":"4","explanation":"four","points":2},
 {"id":"q2","type":"true_false","prompt":"Sky is blue","options":["True","False"],"correct_answer":"True"}]}'::jsonb, true) \gset
select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000d3',false);
select public.start_exam((select id from public.exams)) as att \gset
do $$ begin
  perform t.ok('student sees exam questions but not keys', (select count(*) from public.exam_questions)=2 and (select count(*) from public.exam_question_keys)=0);
  perform t.ok('starting again resumes the same attempt', public.start_exam((select id from public.exams)) = (select id from public.exam_attempts));
end $$;
select public.submit_exam(:'att', '{"q1":"4","q2":"False"}'::jsonb) as res \gset
do $$ begin
  perform t.ok('exam graded server-side', (select score from public.exam_attempts)=2 and (select total from public.exam_attempts)=3 and (select passed from public.exam_attempts));
  perform t.ok('cannot submit twice', t.err($q$select public.submit_exam((select id from public.exam_attempts limit 1),'{}')$q$)='P0001');
end $$;
reset role;
-- late submission scores nothing
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000d4',false);
select public.start_exam((select id from public.exams)) as att2 \gset
reset role;
update public.exam_attempts set deadline = now() - interval '5 minutes' where id = :'att2';
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000d4',false);
select public.submit_exam(:'att2', '{"q1":"4","q2":"True"}'::jsonb) \gset
do $$ begin perform t.ok('answers after the deadline are ignored', (select score from public.exam_attempts where user_id='00000000-0000-0000-0000-0000000000d4')=0); end $$;
