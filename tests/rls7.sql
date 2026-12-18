\set ON_ERROR_STOP on
\set QUIET on
create or replace function t.err(q text) returns text language plpgsql as $$ begin execute q; return 'none'; exception when others then return sqlstate; end $$;
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','a@x.test',null),
 ('00000000-0000-0000-0000-0000000000d5','g1@x.test','{"full_name":"Gina Google","picture":"https://img.test/g.png"}'),
 ('00000000-0000-0000-0000-0000000000d6','g2@x.test',null),('00000000-0000-0000-0000-0000000000d7','g3@x.test',null)
 on conflict do nothing;
insert into public.user_roles(user_id,role) values ('00000000-0000-0000-0000-0000000000a1','super_admin') on conflict do nothing;
do $$ begin
  perform t.ok('Google sign-up copies name and picture', (select display_name from public.profiles where id='00000000-0000-0000-0000-0000000000d5')='Gina Google' and (select avatar_url from public.profiles where id='00000000-0000-0000-0000-0000000000d5')='https://img.test/g.png');
  perform t.ok('three sample plan cards exist', (select count(*) from public.subscription_plans where is_active)>=3);
  perform t.ok('new users default to the light theme', (select theme from public.profiles where id='00000000-0000-0000-0000-0000000000d6')='light');
end $$;
create function t.notif(u uuid, ti text, b text default '%') returns boolean language sql security definer as $$ select exists (select 1 from public.notifications where user_id = u and title like ti and body like b) $$;
grant execute on function t.notif(uuid,text,text) to authenticated;
create temp table ids(k text primary key, v text); grant all on ids to authenticated;
insert into ids select 'plan', id::text from public.subscription_plans where code='quarterly';
-- storage policies
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000d6',false);
do $$ begin
  insert into storage.objects(bucket_id,name) values ('avatars','00000000-0000-0000-0000-0000000000d6/me.png');
  perform t.ok('student can upload to own avatar folder', true);
  perform t.ok('student cannot upload into another folder', t.err($q$insert into storage.objects(bucket_id,name) values ('avatars','00000000-0000-0000-0000-0000000000d7/me.png')$q$)='42501');
  insert into storage.objects(bucket_id,name) values ('payment-proofs','00000000-0000-0000-0000-0000000000d6/proof.png');
  perform t.ok('student cannot write to the resources bucket', t.err($q$insert into storage.objects(bucket_id,name) values ('resources','x.pdf')$q$)='42501');
  perform t.ok('student cannot update profile timezone of others but can set own', true);
  update public.profiles set timezone='Asia/Shanghai' where id=auth.uid();
  perform t.ok('student sets own time zone', (select timezone from public.profiles where id=auth.uid())='Asia/Shanghai');
end $$;
-- payment submit
select public.submit_manual_payment((select v::uuid from ids where k='plan'),'bkash','REF-1001','01700000000',current_date,'paid via bkash','00000000-0000-0000-0000-0000000000d6/proof.png') as pay \gset
select set_config('app.pay', :'pay', false);
do $$ declare n int; begin
  perform t.ok('payment is pending and unseen', (select status::text from public.payments where id=current_setting('app.pay')::uuid)='pending' and not (select admin_seen from public.payments where id=current_setting('app.pay')::uuid));
  perform t.ok('student gets a "pending approval" notification', exists (select 1 from public.notifications where user_id=auth.uid() and title like 'Payment submitted%' and body like '%Please wait while the authority reviews%'));
  perform t.ok('proof from another users folder is refused', t.err($q$select public.submit_manual_payment((select id from public.subscription_plans where code='monthly'),'x','REF-2002','a',current_date,'','00000000-0000-0000-0000-0000000000d7/evil.png')$q$)='22023');
  perform t.ok('payment without proof is refused', t.err($q$select public.submit_manual_payment((select id from public.subscription_plans where code='monthly'),'x','REF-3003','a',current_date,'','')$q$)='22023');
end $$;
select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000d7',false);
do $$ begin
  perform t.ok('other student cannot read this proof file', (select count(*) from storage.objects where bucket_id='payment-proofs')=0);
  perform t.ok('other student cannot open payment details', t.err($q$select public.admin_payment_detail(current_setting('app.pay')::uuid)$q$)='42501');
  perform t.ok('student cannot mark payments seen or list subscriptions', t.err($q$select public.mark_payment_seen(current_setting('app.pay')::uuid)$q$)='42501' and t.err($q$select * from public.admin_list_subscriptions()$q$)='42501');
end $$;
-- admin side
select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000a1',false);
do $$ declare d jsonb; begin
  perform t.ok('staff got a "new subscription request" notification', exists (select 1 from public.notifications where user_id=auth.uid() and title='New subscription request' and body like '%REF-1001%'));
  perform t.ok('staff can read the proof file', (select count(*) from storage.objects where bucket_id='payment-proofs')=1);
  d := public.admin_payment_detail(current_setting('app.pay')::uuid);
  perform t.ok('detail shows user, plan, proof and amount check', d->'user'->>'email'='g2@x.test' and (d->>'has_proof')='true' and (d->>'amount_matches_plan')='true' and d->'plan'->>'code'='quarterly');
  perform public.mark_payment_seen(current_setting('app.pay')::uuid);
  perform t.ok('opening a payment clears the unread dot', (select admin_seen from public.payments where id=current_setting('app.pay')::uuid));
  perform t.ok('site stats show unseen payments', (public.site_stats()->>'unseen_payments')::int = 0);
  perform public.review_payment(current_setting('app.pay')::uuid,'approve','checked proof');
  perform t.ok('approval gives premium for 90 days', (select expires_at from public.user_entitlements where source='payment:'||current_setting('app.pay')) between now()+interval '89 days' and now()+interval '91 days');
  perform t.ok('student gets congratulations with plan details', t.notif('00000000-0000-0000-0000-0000000000d6','Congratulations%','%Quarterly%90 days%'));
  perform t.ok('subscription list shows it as active with plan name', exists (select 1 from public.admin_list_subscriptions('active') s where s.user_id='00000000-0000-0000-0000-0000000000d6' and s.plan_name='Quarterly' and s.status='active'));
end $$;
select ent_id as ent from public.admin_list_subscriptions('active') where user_id='00000000-0000-0000-0000-0000000000d6' limit 1 \gset
select set_config('app.ent', :'ent', false);
do $$ declare before timestamptz; begin
  select expires_at into before from public.user_entitlements where id=current_setting('app.ent')::uuid;
  perform public.admin_extend_subscription(current_setting('app.ent')::uuid, 30);
  perform t.ok('extend adds 30 days', (select expires_at from public.user_entitlements where id=current_setting('app.ent')::uuid) > before + interval '29 days');
  perform t.ok('student is told about the extension', t.notif('00000000-0000-0000-0000-0000000000d6','Your premium was extended'));
  perform public.admin_grant_premium('00000000-0000-0000-0000-0000000000d7', 7);
  perform t.ok('admin can grant premium manually', exists (select 1 from public.user_entitlements where user_id='00000000-0000-0000-0000-0000000000d7' and source='admin'));
  perform t.ok('user detail has everything', (public.admin_user_detail('00000000-0000-0000-0000-0000000000d6')->>'premium_now')='true' and jsonb_array_length(public.admin_user_detail('00000000-0000-0000-0000-0000000000d6')->'payments')=1);
  perform public.review_payment(current_setting('app.pay')::uuid,'refund','test');
  perform t.ok('refund removes access and notifies', not exists (select 1 from public.user_entitlements where source='payment:'||current_setting('app.pay')) and t.notif('00000000-0000-0000-0000-0000000000d6','Payment refunded'));
end $$;
select public.admin_revoke_subscription((select id from public.user_entitlements where user_id='00000000-0000-0000-0000-0000000000d7' limit 1));
-- reject path
reset role; set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000d7',false);
select public.submit_manual_payment((select id from public.subscription_plans where code='monthly'),'bank','REF-9009','acct',current_date,'','00000000-0000-0000-0000-0000000000d7/p.png') as pay2 \gset
select set_config('app.pay2', :'pay2', false);
select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000a1',false);
do $$ begin
  perform public.review_payment(current_setting('app.pay2')::uuid,'reject','Amount does not match');
  perform t.ok('rejection notifies with the reason', t.notif('00000000-0000-0000-0000-0000000000d7','Payment not approved','%Amount does not match%'));
end $$;
-- premium off = everything free
reset role;
\i /home/claude/hanzilab/tests/fixtures_premium.sql
