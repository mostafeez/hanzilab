\set ON_ERROR_STOP on
\set QUIET on
create or replace function t.err(q text) returns text language plpgsql as $$ begin execute q; return 'none'; exception when others then return sqlstate; end $$;
create or replace function t.notif(u uuid, ti text, b text default '%') returns boolean language sql security definer as $$ select exists (select 1 from public.notifications where user_id = u and title like ti and body like b) $$;
grant execute on function t.notif(uuid,text,text) to authenticated;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000a1','a@x.test'),('00000000-0000-0000-0000-0000000000f3','c1@x.test'),('00000000-0000-0000-0000-0000000000f4','c2@x.test') on conflict do nothing;
insert into public.user_roles(user_id,role) values ('00000000-0000-0000-0000-0000000000a1','super_admin') on conflict do nothing;
reset role; insert into public.promo_codes(code, percent) values ('CARD10', 10) on conflict do nothing;
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000f3',false);
select (public.create_online_payment((select id from public.subscription_plans where code='monthly'), 'card10')->>'id') as pay \gset
select set_config('app.pay', :'pay', false);
do $$ declare r record; begin
  select * into r from public.payments where id = current_setting('app.pay')::uuid;
  perform t.ok('card payment starts pending with the discounted amount', r.status='pending' and r.provider='stripe' and r.amount_cents=899 and r.discount_cents=100 and r.method='Card (Stripe)');
  perform public.attach_provider_session(current_setting('app.pay')::uuid, 'cs_test_123');
  perform t.ok('session id is stored as the reference', (select reference from public.payments where id=current_setting('app.pay')::uuid)='cs_test_123');
  perform t.ok('student cannot confirm a payment themselves', t.err($q$select public.confirm_online_payment(current_setting('app.pay')::uuid,'stripe','evt_x','cs_test_123',899,'USD')$q$)='42501');
  perform t.ok('student cannot read other peoples push targets', t.err($q$select * from public.push_targets('all')$q$)='42501');
end $$;
select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000f4',false);
do $$ begin perform t.ok('another student cannot attach to it', t.err($q$select public.attach_provider_session(current_setting('app.pay')::uuid,'cs_evil')$q$)='P0002'); end $$;
reset role;
do $$ declare r text; begin
  r := public.confirm_online_payment(current_setting('app.pay')::uuid,'stripe','evt_1','cs_test_123',100,'USD'); perform t.ok('wrong amount from the provider is NOT approved', r='amount_mismatch' and (select status::text from public.payments where id=current_setting('app.pay')::uuid)='pending');
  r := public.confirm_online_payment(current_setting('app.pay')::uuid,'stripe','evt_2','cs_test_123',899,'usd'); perform t.ok('verified correct payment is approved', r='approved' and (select status::text from public.payments where id=current_setting('app.pay')::uuid)='approved');
  perform t.ok('premium is active for 30 days', (select expires_at from public.user_entitlements where source='payment:'||current_setting('app.pay')) between now()+interval '29 days' and now()+interval '31 days');
  perform t.ok('student got the congratulations notification', t.notif('00000000-0000-0000-0000-0000000000f3','Congratulations%','%card payment%'));
  r := public.confirm_online_payment(current_setting('app.pay')::uuid,'stripe','evt_2','cs_test_123',899,'USD'); perform t.ok('the same webhook event twice does nothing (idempotent)', r='duplicate' and (select count(*) from public.user_entitlements where source='payment:'||current_setting('app.pay'))=1);
  r := public.confirm_online_payment(current_setting('app.pay')::uuid,'stripe','evt_3','cs_test_123',899,'USD'); perform t.ok('a new event for an already-approved payment is ignored', r='ignored' and (select count(*) from public.user_entitlements where source='payment:'||current_setting('app.pay'))=1);
  r := public.confirm_online_payment(gen_random_uuid(),'stripe','evt_4','x',1,'USD'); perform t.ok('unknown payment id is reported, nothing granted', r='not_found');
end $$;
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000f4',false);
select (public.create_online_payment((select id from public.subscription_plans where code='yearly'), 'CARD10')->>'id') as pay2 \gset
select set_config('app.pay2', :'pay2', false);
select set_config('app.m', public.payment_invoice(current_setting('app.pay2')::uuid)->>'method', false);
do $$ begin perform t.ok('invoice shows the card method', current_setting('app.m') = 'Card (Stripe)'); end $$;
reset role;
do $$ declare r text; begin
  r := public.fail_online_payment(current_setting('app.pay2')::uuid,'stripe','evt_5','Checkout session expired'); perform t.ok('expired checkout rejects the pending payment', r='rejected' and (select status::text from public.payments where id=current_setting('app.pay2')::uuid)='rejected');
  perform t.ok('rejected card payment releases the promo use', (select uses from public.promo_codes where code='CARD10')=1);
  perform t.ok('student is told it was not completed', t.notif('00000000-0000-0000-0000-0000000000f4','Card payment not completed'));
end $$;
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000f3',false);
insert into public.push_subscriptions(user_id,endpoint,p256dh,auth) values (auth.uid(),'https://push.example/one','k1','a1');
do $$ begin
  perform t.ok('student can save their own push subscription', (select count(*) from public.push_subscriptions)=1);
  perform t.ok('student cannot save one for someone else', t.err($q$insert into public.push_subscriptions(user_id,endpoint,p256dh,auth) values ('00000000-0000-0000-0000-0000000000f4','https://push.example/two','k','a')$q$)='42501');
end $$;
select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000f4',false);
do $$ begin perform t.ok('push subscriptions are private', (select count(*) from public.push_subscriptions)=0); end $$;
reset role;
do $$ begin
  perform t.ok('push_targets finds a single user for the server', (select count(*) from public.push_targets('user','00000000-0000-0000-0000-0000000000f3'))=1);
  perform t.ok('premium audience includes the paying student', (select count(*) from public.push_targets('premium'))=1 and (select count(*) from public.push_targets('free'))=0);
end $$;
