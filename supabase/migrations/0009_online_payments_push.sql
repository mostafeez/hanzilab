-- HanziLab 0009: online (card) payments confirmed only by a verified provider webhook, and Web Push subscriptions.
alter table public.payments add column provider_ref text;
create unique index payments_provider_ref_idx on public.payments(provider, provider_ref) where provider_ref is not null;

create function public.create_online_payment(p_plan uuid, p_promo text default null, p_provider text default 'stripe') returns jsonb
language plpgsql security definer set search_path = public as $$
declare pl public.subscription_plans%rowtype; pr public.promo_codes%rowtype; disc int := 0; v_code text := upper(trim(coalesce(p_promo, ''))); v uuid; inv text; final int;
begin
  if auth.uid() is null or not public.is_active_user() then raise exception 'forbidden' using errcode = '42501'; end if;
  if not public.premium_enabled() then raise exception 'premium is turned off' using errcode = 'P0001'; end if;
  if p_provider <> 'stripe' then raise exception 'unknown provider' using errcode = '22023'; end if;
  select * into pl from public.subscription_plans where id = p_plan and is_active; if not found then raise exception 'plan not found' using errcode = 'P0002'; end if;
  if v_code <> '' then
    select * into pr from public.promo_codes where promo_codes.code = v_code for update;
    if not found or not pr.is_active or (pr.expires_at is not null and pr.expires_at < now()) or (pr.max_uses is not null and pr.uses >= pr.max_uses) or (pr.plan_id is not null and pr.plan_id <> p_plan) then raise exception 'promo code is not valid' using errcode = 'P0003'; end if;
    disc := round(pl.price_cents * pr.percent / 100.0)::int; update public.promo_codes set uses = uses + 1 where id = pr.id;
  end if;
  final := pl.price_cents - disc; if final <= 0 then raise exception 'amount must be positive' using errcode = '22023'; end if;
  insert into public.payments(user_id, plan_id, amount_cents, currency, method, reference, provider, original_cents, discount_cents, promo_code, details)   -- amount always from the plan and promo
  values (auth.uid(), pl.id, final, pl.currency, 'Card (Stripe)', 'pending-' || gen_random_uuid(), p_provider, pl.price_cents, disc, nullif(v_code, ''), '{}') returning id, invoice_no into v, inv;
  return jsonb_build_object('id', v, 'invoice_no', inv, 'amount_cents', final, 'currency', pl.currency, 'plan_name', pl.name, 'duration_days', pl.duration_days);
end $$;

create function public.attach_provider_session(p_payment uuid, p_ref text) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.payments set reference = left(p_ref, 200), provider_ref = left(p_ref, 200) where id = p_payment and user_id = auth.uid() and status = 'pending' and provider <> 'manual' and provider_ref is null;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
end $$;

-- Called by the webhook route with the service role ONLY (never by a browser). Idempotent per provider event.
create function public.confirm_online_payment(p_payment uuid, p_provider text, p_event_id text, p_provider_ref text, p_amount_cents int, p_currency text, p_payload jsonb default '{}') returns text
language plpgsql security definer set search_path = public as $$
declare n int; pay public.payments%rowtype; pl public.subscription_plans%rowtype; v_exp timestamptz; v_base timestamptz; v_life boolean;
begin
  insert into public.payment_events(provider, event_id, payload) values (p_provider, p_event_id, coalesce(p_payload, '{}')) on conflict (provider, event_id) do nothing;
  get diagnostics n = row_count; if n = 0 then return 'duplicate'; end if;
  select * into pay from public.payments where id = p_payment for update; if not found then return 'not_found'; end if;
  if pay.provider <> p_provider then return 'provider_mismatch'; end if;
  if pay.status <> 'pending' then return 'ignored'; end if;
  if pay.amount_cents <> p_amount_cents or lower(pay.currency) <> lower(p_currency) then
    update public.payments set review_note = format('Amount mismatch: provider reported %s %s', p_amount_cents, p_currency), admin_seen = false where id = pay.id; return 'amount_mismatch'; end if;
  select * into pl from public.subscription_plans where id = pay.plan_id;
  if pl.grants_all_premium then
    v_life := exists (select 1 from public.user_entitlements where user_id = pay.user_id and scope = 'all_premium' and expires_at is null);
    v_base := coalesce((select max(expires_at) from public.user_entitlements where user_id = pay.user_id and scope = 'all_premium' and expires_at > now()), now());
    v_exp := case when pl.duration_days is null or v_life then null else v_base + make_interval(days => pl.duration_days) end;
    insert into public.user_entitlements(user_id, scope, source, expires_at) values (pay.user_id, 'all_premium', 'payment:' || pay.id, v_exp);
  end if;
  update public.payments set status = 'approved', reviewed_at = now(), review_note = 'Paid online (' || p_provider || ')', provider_ref = coalesce(provider_ref, left(p_provider_ref, 200)), admin_seen = true where id = pay.id;
  insert into public.notifications(user_id, title, body) values (pay.user_id, 'Congratulations! Your plan is approved',
    format('Your card payment of %s %s for the %s plan was received and approved. %s You can now open every premium lesson, mock exam and resource. Thank you for choosing HanziLab!', to_char(pay.amount_cents / 100.0, 'FM999990.00'), pay.currency, pl.name,
      case when v_exp is null then 'Premium access is active with no expiry date.' else format('Premium access is active until %s (%s days).', to_char(v_exp, 'YYYY-MM-DD'), pl.duration_days) end));
  insert into public.admin_audit_logs(actor_id, action, target_type, target_id, details) values (null, 'payment.approve_online', 'payment', pay.id::text, jsonb_build_object('provider', p_provider, 'event', p_event_id));
  return 'approved';
end $$;

create function public.fail_online_payment(p_payment uuid, p_provider text, p_event_id text, p_reason text) returns text
language plpgsql security definer set search_path = public as $$
declare n int; pay public.payments%rowtype;
begin
  insert into public.payment_events(provider, event_id, payload) values (p_provider, p_event_id, jsonb_build_object('reason', p_reason)) on conflict (provider, event_id) do nothing;
  get diagnostics n = row_count; if n = 0 then return 'duplicate'; end if;
  select * into pay from public.payments where id = p_payment for update; if not found or pay.provider <> p_provider or pay.status <> 'pending' then return 'ignored'; end if;
  update public.payments set status = 'rejected', reviewed_at = now(), review_note = left(coalesce(p_reason, 'Payment was not completed'), 500), admin_seen = true where id = pay.id;
  insert into public.notifications(user_id, title, body) values (pay.user_id, 'Card payment not completed', 'Your card payment was not completed, so no plan was activated. You can try again from the Premium page.');
  return 'rejected';
end $$;

-- ───────── Web Push ─────────
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (length(endpoint) <= 1000), p256dh text not null, auth text not null, user_agent text, created_at timestamptz not null default now()
);
create index on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
create policy push_own on public.push_subscriptions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_active_user());
revoke all on public.push_subscriptions from anon, authenticated; grant select, insert, update, delete on public.push_subscriptions to authenticated;

create function public.push_targets(p_audience text, p_user uuid default null) returns table (user_id uuid, endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = public as $$
  select s.user_id, s.endpoint, s.p256dh, s.auth from public.push_subscriptions s join public.profiles p on p.id = s.user_id and p.status = 'active' where
    p_audience = 'all' or (p_audience = 'user' and s.user_id = p_user)
    or (p_audience = 'premium' and exists (select 1 from public.user_entitlements e where e.user_id = s.user_id and e.scope = 'all_premium' and (e.expires_at is null or e.expires_at > now())))
    or (p_audience = 'free' and not exists (select 1 from public.user_entitlements e where e.user_id = s.user_id and e.scope = 'all_premium' and (e.expires_at is null or e.expires_at > now())))
$$;

revoke all on function public.create_online_payment(uuid,text,text), public.attach_provider_session(uuid,text), public.confirm_online_payment(uuid,text,text,text,int,text,jsonb), public.fail_online_payment(uuid,text,text,text), public.push_targets(text,uuid) from public, anon, authenticated;
grant execute on function public.create_online_payment(uuid,text,text), public.attach_provider_session(uuid,text) to authenticated;
do $$ begin if exists (select 1 from pg_roles where rolname = 'service_role') then
  grant execute on function public.confirm_online_payment(uuid,text,text,text,int,text,jsonb), public.fail_online_payment(uuid,text,text,text), public.push_targets(text,uuid) to service_role;
end if; end $$;

-- the invoice also reports the provider (manual or stripe)
create or replace function public.payment_invoice(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p public.payments%rowtype; pl public.subscription_plans%rowtype; pr public.profiles%rowtype; em text; site text;
begin
  select * into p from public.payments where id = p_id; if not found then return null; end if;
  if p.user_id <> auth.uid() and not public.has_permission('payments.read') then return null; end if;
  select * into pl from public.subscription_plans where id = p.plan_id; select * into pr from public.profiles where id = p.user_id; select email::text into em from auth.users where id = p.user_id;
  select value #>> '{}' into site from public.platform_settings where key = 'site_name';
  return jsonb_build_object('site_name', coalesce(site, 'HanziLab'), 'invoice_no', p.invoice_no, 'created_at', p.created_at, 'status', p.status, 'provider', p.provider, 'reference', p.reference, 'method', coalesce(p.method, 'Manual'), 'details', p.details, 'note', p.note,
    'promo_code', p.promo_code, 'currency', p.currency, 'original_cents', coalesce(p.original_cents, p.amount_cents + p.discount_cents), 'discount_cents', p.discount_cents, 'amount_cents', p.amount_cents, 'reviewed_at', p.reviewed_at,
    'method_fields', (select fields from public.payment_methods where id = p.method_id), 'plan', jsonb_build_object('name', pl.name, 'duration_days', pl.duration_days), 'student', jsonb_build_object('name', pr.display_name, 'email', em, 'student_no', pr.student_no, 'country', pr.country));
end $$;
