\set ON_ERROR_STOP on
\set QUIET on
create or replace function t.err(q text) returns text language plpgsql as $$ begin execute q; return 'none'; exception when others then return sqlstate; end $$;
create or replace function t.notif(u uuid, ti text, b text default '%') returns boolean language sql security definer as $$ select exists (select 1 from public.notifications where user_id = u and title like ti and body like b) $$;
grant execute on function t.notif(uuid,text,text) to authenticated;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000a1','a@x.test'),('00000000-0000-0000-0000-0000000000d8','p1@x.test'),('00000000-0000-0000-0000-0000000000d9','p2@x.test') on conflict do nothing;
insert into public.user_roles(user_id,role) values ('00000000-0000-0000-0000-0000000000a1','super_admin') on conflict do nothing;
do $$ begin
  perform t.ok('user IDs start at 301', (select min(student_no) from public.profiles)=301);
  perform t.ok('IDs keep counting up', (select max(student_no) from public.profiles) = 300 + (select count(*) from public.profiles));
  perform t.ok('seven sample payment methods exist', (select count(*) from public.payment_methods)=7);
end $$;
-- admin creates promo + method (RLS)
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000a1',false);
insert into public.promo_codes(code, percent, max_uses) values ('SAVE20', 20, 1), ('OLD10', 10, null);
update public.promo_codes set expires_at = now() - interval '1 day' where code = 'OLD10';
insert into public.promo_codes(code, percent, plan_id) values ('MONTHLYONLY', 50, (select id from public.subscription_plans where code='yearly'));
update public.payment_methods set fields = '[{"key":"sender","label":"Your bKash number","required":true}]'::jsonb where code='bkash';
do $$ begin perform t.ok('admin can read promo codes', (select count(*) from public.promo_codes)=3); end $$;
-- student
select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000d8',false);
create temp table ids(k text primary key, v text); grant all on ids to authenticated;
insert into ids select 'plan', id::text from public.subscription_plans where code='monthly'; insert into ids select 'bkash', id::text from public.payment_methods where code='bkash';
do $$ declare q jsonb; begin
  perform t.ok('student cannot read promo codes', (select count(*) from public.promo_codes)=0);
  perform t.ok('student cannot create a payment method', t.err($q$insert into public.payment_methods(code,name) values ('evil','Evil')$q$)='42501');
  perform t.ok('student cannot create a promo code', t.err($q$insert into public.promo_codes(code,percent) values ('FREE100',100)$q$)='42501');
  q := public.quote_payment((select v::uuid from ids where k='plan'), 'save20');
  perform t.ok('quote applies 20% live (999 -> 799)', (q->>'valid')='true' and (q->>'discount_cents')::int = 200 and (q->>'final_cents')::int = 799 and (q->>'percent')::int = 20);
  perform t.ok('quote without code shows full price', (public.quote_payment((select v::uuid from ids where k='plan'), '')->>'final_cents')::int = 999);
  perform t.ok('expired code is refused', (public.quote_payment((select v::uuid from ids where k='plan'), 'OLD10')->>'valid')='false');
  perform t.ok('unknown code is refused', (public.quote_payment((select v::uuid from ids where k='plan'), 'NOPE')->>'valid')='false');
  perform t.ok('code restricted to another plan is refused', (public.quote_payment((select v::uuid from ids where k='plan'), 'MONTHLYONLY')->>'valid')='false');
  perform t.ok('missing required method field is refused', t.err($q$select public.submit_payment((select v::uuid from ids where k='plan'),(select v::uuid from ids where k='bkash'),'TRX-AAAA1','{}'::jsonb,'','00000000-0000-0000-0000-0000000000d8/p.png',null)$q$)='22023');
  perform t.ok('proof in another folder is refused', t.err($q$select public.submit_payment((select v::uuid from ids where k='plan'),(select v::uuid from ids where k='bkash'),'TRX-AAAA2','{"sender":"017"}'::jsonb,'','00000000-0000-0000-0000-0000000000d9/p.png',null)$q$)='22023');
end $$;
select public.submit_payment((select v::uuid from ids where k='plan'),(select v::uuid from ids where k='bkash'),'TRX-1234','{"sender":"01700000000"}'::jsonb,'thanks','00000000-0000-0000-0000-0000000000d8/p.png','save20') as pay \gset
select set_config('app.pay', :'pay', false);
do $$ declare inv jsonb; begin
  perform t.ok('payment stores the discounted amount', (select amount_cents from public.payments where id=current_setting('app.pay')::uuid)=799 and (select discount_cents from public.payments where id=current_setting('app.pay')::uuid)=200 and (select original_cents from public.payments where id=current_setting('app.pay')::uuid)=999);
  perform t.ok('student is told the request was submitted', t.notif('00000000-0000-0000-0000-0000000000d8','Your request has been submitted','%wait for approval%'));
  perform t.ok('invoice number is generated', (select invoice_no from public.payments where id=current_setting('app.pay')::uuid) ~ '^INV-[0-9]{4}-[0-9]{6}$');
  inv := public.payment_invoice(current_setting('app.pay')::uuid);
  perform t.ok('owner can read the invoice with promo, method and details', inv->>'promo_code'='SAVE20' and inv->>'method'='bKash' and inv->'details'->>'sender'='01700000000' and (inv->>'discount_cents')::int=200 and inv->'plan'->>'name'='Monthly');
  perform t.ok('promo with max_uses 1 is now used up', (public.quote_payment((select v::uuid from ids where k='plan'), 'SAVE20')->>'valid')='false');
end $$;
select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000d9',false);
do $$ begin perform t.ok('another student cannot read the invoice', public.payment_invoice(current_setting('app.pay')::uuid) is null); end $$;
select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000a1',false);
do $$ declare d jsonb; begin
  perform t.ok('staff can read the invoice', public.payment_invoice(current_setting('app.pay')::uuid) is not null);
  d := public.admin_payment_detail(current_setting('app.pay')::uuid);
  perform t.ok('admin amount check understands the discount', (d->>'amount_matches_plan')='true');
  perform public.review_payment(current_setting('app.pay')::uuid, 'reject', 'blurry proof');
  perform t.ok('rejecting releases the promo use', (select uses from public.promo_codes where code='SAVE20')=0);
  perform t.ok('code works again after rejection', (public.quote_payment((select v::uuid from ids where k='plan'), 'SAVE20')->>'valid')='true');
end $$;
reset role;
set role authenticated; select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000a1',false);
insert into storage.objects(bucket_id,name) values ('payment-assets','qr/bkash.png');
do $$ begin perform t.ok('staff can upload payment pictures', true); end $$;
select set_config('request.jwt.sub','00000000-0000-0000-0000-0000000000d8',false);
do $$ begin
  perform t.ok('student cannot upload payment pictures', t.err($q$insert into storage.objects(bucket_id,name) values ('payment-assets','qr/fake.png')$q$)='42501');
  perform t.ok('anyone can see payment pictures', (select count(*) from storage.objects where bucket_id='payment-assets')>=1);
end $$;
