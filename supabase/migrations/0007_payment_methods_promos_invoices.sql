-- HanziLab 0007: user IDs from HL-00301, payment methods (logos, QR pictures, per-method instructions and fields),
-- promo codes with live discounts, invoice numbers and an invoice data function.

-- ───────── User IDs start at HL-00301 ─────────
with ranked as (select id, 300 + row_number() over (order by created_at, id) as rn from public.profiles) update public.profiles p set student_no = r.rn from ranked r where p.id = r.id;
select setval(pg_get_serial_sequence('public.profiles', 'student_no'), greatest((select coalesce(max(student_no), 300) from public.profiles), 300));

create or replace function public.admin_list_users(p_q text default null, p_status text default null, p_role text default null, p_plan text default null, p_limit int default 100, p_offset int default 0)
returns table (id uuid, student_no bigint, display_name text, email text, status text, country text, created_at timestamptz, last_seen timestamptz, roles text[], is_premium boolean, completed int, attempts int, total_count bigint)
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_permission('users.read') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select * from (select p.id, p.student_no, p.display_name, u.email::text, p.status::text, p.country, p.created_at,
      (select max(v.created_at) from public.page_views v where v.user_id = p.id),
      array(select r.role::text from public.user_roles r where r.user_id = p.id and r.role <> 'student'),
      exists (select 1 from public.user_entitlements e where e.user_id = p.id and e.scope = 'all_premium' and (e.expires_at is null or e.expires_at > now())) as prem,
      (select count(*)::int from public.learning_progress lp where lp.user_id = p.id and lp.status = 'completed'),
      (select count(*)::int from public.exercise_attempts a where a.user_id = p.id),
      count(*) over()
    from public.profiles p join auth.users u on u.id = p.id
    where (coalesce(p_q,'') = '' or p.display_name ilike '%' || p_q || '%' or u.email ilike '%' || p_q || '%'
           or 'HL-' || lpad(p.student_no::text, 5, '0') ilike '%' || p_q || '%' or p.student_no::text = regexp_replace(p_q, '\D', '', 'g'))
      and (coalesce(p_status,'') = '' or p.status::text = p_status)
      and (coalesce(p_role,'') = '' or exists (select 1 from public.user_roles r where r.user_id = p.id and r.role::text = p_role))
  ) s
  where (coalesce(p_plan,'') = '' or (p_plan = 'premium' and s.prem) or (p_plan = 'free' and not s.prem))
  order by s.created_at desc limit least(greatest(p_limit,1), 500) offset greatest(p_offset,0);
end $$;

-- ───────── Payment methods ─────────
create table public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9_-]{2,40}$'),
  name text not null check (length(name) between 1 and 60),
  brand text not null default 'generic',          -- picks a built-in logo; logo_path overrides it
  logo_path text, qr_path text,
  account_label text, account_value text,         -- e.g. "bKash number" / "01XXXXXXXXX"
  instructions text,
  fields jsonb not null default '[]',             -- extra details the student must give: [{"key","label","required"}]
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.payment_methods enable row level security;
create policy pm_read on public.payment_methods for select to authenticated using (is_active or public.has_permission('payments.read'));
create policy pm_write on public.payment_methods for all to authenticated using (public.has_permission('payments.write')) with check (public.has_permission('payments.write'));
revoke all on public.payment_methods from anon, authenticated; grant select, insert, update, delete on public.payment_methods to authenticated;
insert into public.payment_methods(code, name, brand, account_label, account_value, instructions, fields, sort_order) values
 ('bkash', 'bKash', 'bkash', 'bKash number', 'Set in Admin', E'1. Open the bKash app and choose Send Money.\n2. Send the exact amount shown to the number above.\n3. Copy the Transaction ID (TrxID) and fill in the form.', '[{"key":"sender","label":"Your bKash number","required":true}]', 1),
 ('nagad', 'Nagad', 'nagad', 'Nagad number', 'Set in Admin', E'1. Open the Nagad app and choose Send Money.\n2. Send the exact amount to the number above.\n3. Copy the Transaction ID and fill in the form.', '[{"key":"sender","label":"Your Nagad number","required":true}]', 2),
 ('rocket', 'Rocket', 'rocket', 'Rocket number', 'Set in Admin', 'Send the exact amount to the number above, then fill in the form.', '[{"key":"sender","label":"Your Rocket number","required":true}]', 3),
 ('bank', 'Bank transfer', 'bank', 'Account', 'Set in Admin', 'Transfer the exact amount to the bank account above, then fill in the form and attach the receipt.', '[{"key":"sender","label":"Your account name","required":true}]', 4),
 ('alipay', 'Alipay', 'alipay', 'Alipay account', 'Set in Admin', 'Scan the QR code with Alipay and pay the exact amount, then fill in the form.', '[{"key":"sender","label":"Your Alipay account","required":false}]', 5),
 ('wechat', 'WeChat Pay', 'wechat', 'WeChat ID', 'Set in Admin', 'Scan the QR code with WeChat and pay the exact amount, then fill in the form.', '[{"key":"sender","label":"Your WeChat ID","required":false}]', 6),
 ('paypal', 'PayPal', 'paypal', 'PayPal email', 'Set in Admin', 'Send the exact amount to the PayPal email above as Friends and Family, then fill in the form.', '[{"key":"sender","label":"Your PayPal email","required":true}]', 7)
on conflict do nothing;   -- sample methods: edit the details, QR pictures and fields in Admin > Payment methods

-- ───────── Promo codes ─────────
create table public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code) and code ~ '^[A-Z0-9_-]{3,30}$'),
  percent int not null check (percent between 1 and 100),
  max_uses int check (max_uses > 0), uses int not null default 0,
  expires_at timestamptz, plan_id uuid references public.subscription_plans(id) on delete cascade,
  is_active boolean not null default true, note text, created_at timestamptz not null default now()
);
alter table public.promo_codes enable row level security;
create policy promo_read on public.promo_codes for select to authenticated using (public.has_permission('payments.read'));
create policy promo_write on public.promo_codes for all to authenticated using (public.has_permission('payments.write')) with check (public.has_permission('payments.write'));
revoke all on public.promo_codes from anon, authenticated; grant select, insert, update, delete on public.promo_codes to authenticated;

-- ───────── Payments: method, promo, details, invoice number ─────────
create sequence public.payment_invoice_seq;
alter table public.payments add column method_id uuid references public.payment_methods(id) on delete set null, add column original_cents int, add column discount_cents int not null default 0,
  add column promo_code text, add column details jsonb not null default '{}', add column invoice_no text unique;
create function public.payments_set_invoice() returns trigger language plpgsql as $$
begin if new.invoice_no is null then new.invoice_no := 'INV-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.payment_invoice_seq')::text, 6, '0'); end if; return new; end $$;
create trigger payments_invoice before insert on public.payments for each row execute function public.payments_set_invoice();
update public.payments set invoice_no = 'INV-' || to_char(created_at, 'YYYY') || '-' || lpad(nextval('public.payment_invoice_seq')::text, 6, '0') where invoice_no is null;
create function public.payments_release_promo() returns trigger language plpgsql security definer set search_path = public as $$
begin if new.status = 'rejected' and old.status = 'pending' and new.promo_code is not null then update public.promo_codes set uses = greatest(uses - 1, 0) where code = new.promo_code; end if; return new; end $$;
create trigger payments_promo_release after update of status on public.payments for each row execute function public.payments_release_promo();

-- live price for the payment form (also validates the promo code)
create function public.quote_payment(p_plan uuid, p_promo text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare pl public.subscription_plans%rowtype; pr public.promo_codes%rowtype; disc int := 0; ok boolean := true; msg text := null; v_code text := upper(trim(coalesce(p_promo, '')));
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into pl from public.subscription_plans where id = p_plan and is_active; if not found then raise exception 'plan not found' using errcode = 'P0002'; end if;
  if v_code <> '' then
    select * into pr from public.promo_codes where promo_codes.code = v_code;
    if not found or not pr.is_active then ok := false; msg := 'This promo code is not valid.';
    elsif pr.expires_at is not null and pr.expires_at < now() then ok := false; msg := 'This promo code has expired.';
    elsif pr.max_uses is not null and pr.uses >= pr.max_uses then ok := false; msg := 'This promo code has been fully used.';
    elsif pr.plan_id is not null and pr.plan_id <> p_plan then ok := false; msg := 'This promo code does not apply to this plan.';
    else disc := round(pl.price_cents * pr.percent / 100.0)::int; msg := pr.percent || '% discount applied'; end if;
  end if;
  return jsonb_build_object('valid', ok, 'message', msg, 'currency', pl.currency, 'price_cents', pl.price_cents, 'discount_cents', disc, 'final_cents', pl.price_cents - disc, 'percent', case when disc > 0 then pr.percent else 0 end);
end $$;

create function public.submit_payment(p_plan uuid, p_method uuid, p_reference text, p_details jsonb, p_note text, p_proof text, p_promo text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare pl public.subscription_plans%rowtype; m public.payment_methods%rowtype; pr public.promo_codes%rowtype; f jsonb; disc int := 0; v_code text := upper(trim(coalesce(p_promo, ''))); v uuid; who text; inv text; final int;
begin
  if auth.uid() is null or not public.is_active_user() then raise exception 'forbidden' using errcode = '42501'; end if;
  if not public.premium_enabled() then raise exception 'premium is turned off' using errcode = 'P0001'; end if;
  select * into pl from public.subscription_plans where id = p_plan and is_active; if not found then raise exception 'plan not found' using errcode = 'P0002'; end if;
  select * into m from public.payment_methods where id = p_method and is_active; if not found then raise exception 'payment method not found' using errcode = 'P0002'; end if;
  if length(trim(coalesce(p_reference, ''))) < 4 then raise exception 'reference too short' using errcode = '22023'; end if;
  if coalesce(p_proof, '') not like auth.uid()::text || '/%' or length(p_proof) > 300 then raise exception 'payment proof is required' using errcode = '22023'; end if;
  for f in select * from jsonb_array_elements(m.fields) loop
    if coalesce((f->>'required')::boolean, false) and coalesce(trim(p_details->>(f->>'key')), '') = '' then raise exception 'missing: %', f->>'label' using errcode = '22023'; end if;
  end loop;
  if v_code <> '' then
    select * into pr from public.promo_codes where promo_codes.code = v_code for update;
    if not found or not pr.is_active or (pr.expires_at is not null and pr.expires_at < now()) or (pr.max_uses is not null and pr.uses >= pr.max_uses) or (pr.plan_id is not null and pr.plan_id <> p_plan) then raise exception 'promo code is not valid' using errcode = 'P0003'; end if;
    disc := round(pl.price_cents * pr.percent / 100.0)::int; update public.promo_codes set uses = uses + 1 where id = pr.id;
  end if;
  final := pl.price_cents - disc;
  insert into public.payments(user_id, plan_id, amount_cents, currency, method, reference, proof_path, note, method_id, original_cents, discount_cents, promo_code, details)   -- the amount always comes from the plan and the promo, never from the browser
  values (auth.uid(), pl.id, final, pl.currency, m.name, trim(p_reference), p_proof, left(p_note, 500), m.id, pl.price_cents, disc, nullif(v_code, ''), coalesce(p_details, '{}')) returning id, invoice_no into v, inv;
  insert into public.notifications(user_id, title, body) values (auth.uid(), 'Your request has been submitted',
    format('Your request has been submitted. Please wait for approval: we will notify you here as soon as your %s plan is approved. Invoice %s.', pl.name, inv));
  select coalesce(display_name, 'A student') into who from public.profiles where id = auth.uid();
  insert into public.notifications(user_id, title, body)
  select distinct ur.user_id, 'New subscription request', format('%s requested the %s plan (%s %s via %s). Reference %s. Open Payments to check the proof.', who, pl.name, to_char(final / 100.0, 'FM999990.00'), pl.currency, m.name, trim(p_reference))
  from public.user_roles ur join public.role_permissions rp on rp.role = ur.role join public.profiles p on p.id = ur.user_id and p.status = 'active' where rp.permission in ('payments.write', '*');
  return v;
end $$;

-- everything the invoice needs, for the owner or staff only
create function public.payment_invoice(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p public.payments%rowtype; pl public.subscription_plans%rowtype; pr public.profiles%rowtype; em text; site text;
begin
  select * into p from public.payments where id = p_id; if not found then return null; end if;
  if p.user_id <> auth.uid() and not public.has_permission('payments.read') then return null; end if;
  select * into pl from public.subscription_plans where id = p.plan_id; select * into pr from public.profiles where id = p.user_id; select email::text into em from auth.users where id = p.user_id;
  select value #>> '{}' into site from public.platform_settings where key = 'site_name';
  return jsonb_build_object('site_name', coalesce(site, 'HanziLab'), 'invoice_no', p.invoice_no, 'created_at', p.created_at, 'status', p.status, 'reference', p.reference, 'method', coalesce(p.method, 'Manual'), 'details', p.details, 'note', p.note,
    'promo_code', p.promo_code, 'currency', p.currency, 'original_cents', coalesce(p.original_cents, p.amount_cents + p.discount_cents), 'discount_cents', p.discount_cents, 'amount_cents', p.amount_cents, 'reviewed_at', p.reviewed_at,
    'method_fields', (select fields from public.payment_methods where id = p.method_id), 'plan', jsonb_build_object('name', pl.name, 'duration_days', pl.duration_days), 'student', jsonb_build_object('name', pr.display_name, 'email', em, 'student_no', pr.student_no, 'country', pr.country));
end $$;

-- payment detail for admins: amount check now understands promo discounts
create or replace function public.admin_payment_detail(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments%rowtype; pl public.subscription_plans%rowtype; pr public.profiles%rowtype; em text; r jsonb;
begin
  if not public.has_permission('payments.read') then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into p from public.payments where id = p_id; if not found then return null; end if;
  select * into pl from public.subscription_plans where id = p.plan_id; select * into pr from public.profiles where id = p.user_id; select email::text into em from auth.users where id = p.user_id;
  r := jsonb_build_object('payment', to_jsonb(p), 'plan', to_jsonb(pl),
    'user', jsonb_build_object('id', pr.id, 'student_no', pr.student_no, 'display_name', pr.display_name, 'email', em, 'status', pr.status, 'country', pr.country, 'joined', pr.created_at),
    'amount_matches_plan', coalesce(p.original_cents, p.amount_cents + p.discount_cents) = pl.price_cents and p.amount_cents = pl.price_cents - p.discount_cents,
    'has_proof', coalesce(p.proof_path, '') <> '', 'premium_now', exists (select 1 from public.user_entitlements e where e.user_id = p.user_id and e.scope = 'all_premium' and (e.expires_at is null or e.expires_at > now())),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'amount_cents', x.amount_cents, 'currency', x.currency, 'status', x.status, 'created_at', x.created_at) order by x.created_at desc), '[]') from public.payments x where x.user_id = p.user_id and x.id <> p.id));
  return r;
end $$;

revoke all on function public.quote_payment(uuid,text), public.submit_payment(uuid,uuid,text,jsonb,text,text,text), public.payment_invoice(uuid), public.payments_set_invoice(), public.payments_release_promo() from public, anon, authenticated;
grant execute on function public.quote_payment(uuid,text), public.submit_payment(uuid,uuid,text,jsonb,text,text,text), public.payment_invoice(uuid) to authenticated;

-- ───────── Storage for method logos and QR pictures (public read, staff write) ─────────
do $$ begin
  if to_regclass('storage.objects') is not null then
    insert into storage.buckets(id, name, public) values ('payment-assets', 'payment-assets', true) on conflict (id) do nothing;
    create policy pa_read on storage.objects for select to anon, authenticated using (bucket_id = 'payment-assets');
    create policy pa_insert on storage.objects for insert to authenticated with check (bucket_id = 'payment-assets' and public.has_permission('payments.write'));
    create policy pa_update on storage.objects for update to authenticated using (bucket_id = 'payment-assets' and public.has_permission('payments.write'));
    create policy pa_delete on storage.objects for delete to authenticated using (bucket_id = 'payment-assets' and public.has_permission('payments.write'));
  end if;
end $$;
