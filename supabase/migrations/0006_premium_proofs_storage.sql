-- HanziLab 0006: premium on/off switch, plan cards, payment proof + review notifications, subscription management,
-- user directory detail, time zone, light default theme, Google sign-up metadata, storage buckets and policies.

-- ───────── Profiles: time zone, default theme light ─────────
alter table public.profiles alter column theme set default 'light';
update public.profiles set theme = 'light' where theme = 'cream';
alter table public.profiles add column timezone text not null default 'UTC' check (length(timezone) <= 64);
grant update (timezone) on public.profiles to authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin   -- works for email sign-ups and for Google (name / picture come from the provider)
  insert into public.profiles(id, display_name, avatar_url) values (new.id,
    coalesce(nullif(new.raw_user_meta_data->>'display_name',''), nullif(new.raw_user_meta_data->>'full_name',''), nullif(new.raw_user_meta_data->>'name',''), split_part(new.email,'@',1)),
    coalesce(nullif(new.raw_user_meta_data->>'avatar_url',''), nullif(new.raw_user_meta_data->>'picture','')));
  insert into public.user_roles(user_id, role) values (new.id, 'student');
  return new;
end $$;

-- ───────── Premium switch: when off, everything is free ─────────
insert into public.platform_settings(key, value, is_public) values
 ('premium_enabled','true',true), ('seo_title','"HanziLab - Learn Chinese Smarter | HSK 3.0 Lessons, Vocabulary and Practice"',true),
 ('seo_description','"Learn Chinese online with interactive HSK 3.0 lessons: vocabulary with pinyin and audio, chat-style dialogues, grammar, practice exercises and mock exams."',true)
on conflict do nothing;
create function public.premium_enabled() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select value::text not in ('false', '"false"') from public.platform_settings where key = 'premium_enabled'), true)
$$;
create or replace function public.has_premium() returns boolean language sql stable security definer set search_path = public as $$
  select not public.premium_enabled() or exists (select 1 from public.user_entitlements e where e.user_id = auth.uid() and e.scope = 'all_premium' and (e.expires_at is null or e.expires_at > now()))
$$;
create or replace function public.can_access_chapter(p_chapter uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.chapters c where c.id = p_chapter and (
    public.has_permission('content.read')
    or (c.status = 'published' and (c.access_type = 'free' or not public.premium_enabled()
         or exists (select 1 from public.user_entitlements e where e.user_id = auth.uid() and (e.expires_at is null or e.expires_at > now())
                    and (e.scope = 'all_premium' or (e.scope = 'chapter' and e.chapter_id = c.id)))))))
$$;

-- ───────── Plan cards ─────────
alter table public.subscription_plans add column description text, add column features text[] not null default '{}', add column badge text, add column sort_order int not null default 0;
insert into public.subscription_plans(code, name, price_cents, currency, duration_days, grants_all_premium, description, features, badge, sort_order)
select * from (values
  ('monthly', 'Monthly', 999, 'USD', 30, true, 'Flexible access, cancel any time.', array['All premium lessons','Mock exams','Study resources','Priority support'], null, 1),
  ('quarterly', 'Quarterly', 2499, 'USD', 90, true, 'Best for a focused semester.', array['All premium lessons','Mock exams','Study resources','Priority support','Save 17%'], 'Most popular', 2),
  ('yearly', 'Yearly', 7999, 'USD', 365, true, 'The lowest price per month.', array['All premium lessons','Mock exams','Study resources','Priority support','Save 33%'], 'Best value', 3)
) v(code, name, price_cents, currency, duration_days, grants_all_premium, description, features, badge, sort_order)
where not exists (select 1 from public.subscription_plans);   -- sample offers: edit prices and wording in Admin > Plans

-- ───────── Payments: proof, details, admin "unread" flag ─────────
alter table public.payments add column proof_path text, add column payer_account text, add column paid_at date, add column note text, add column admin_seen boolean not null default false;
create index on public.payments(created_at desc) where status = 'pending' and not admin_seen;

drop function public.submit_manual_payment(uuid, text, text);
create function public.submit_manual_payment(p_plan uuid, p_method text, p_reference text, p_account text, p_paid_at date, p_note text, p_proof text) returns uuid
language plpgsql security definer set search_path = public as $$
declare pl public.subscription_plans%rowtype; v uuid; who text;
begin
  if auth.uid() is null or not public.is_active_user() then raise exception 'forbidden' using errcode = '42501'; end if;
  if not public.premium_enabled() then raise exception 'premium is turned off' using errcode = 'P0001'; end if;
  select * into pl from public.subscription_plans where id = p_plan and is_active;
  if not found then raise exception 'plan not found' using errcode = 'P0002'; end if;
  if length(trim(coalesce(p_reference,''))) < 4 then raise exception 'reference too short' using errcode = '22023'; end if;
  if coalesce(p_proof,'') not like auth.uid()::text || '/%' or length(p_proof) > 300 then raise exception 'payment proof is required' using errcode = '22023'; end if;
  insert into public.payments(user_id, plan_id, amount_cents, currency, method, reference, proof_path, payer_account, paid_at, note)   -- amount always comes from the plan
  values (auth.uid(), pl.id, pl.price_cents, pl.currency, left(coalesce(p_method,'manual'), 40), trim(p_reference), p_proof, left(p_account, 80), p_paid_at, left(p_note, 500)) returning id into v;
  insert into public.notifications(user_id, title, body) values (auth.uid(), 'Payment submitted: pending approval',
    format('We received your payment for the %s plan (%s %s). Please wait while the authority reviews and approves your plan. You will get a notification here as soon as it is approved.', pl.name, to_char(pl.price_cents / 100.0, 'FM999990.00'), pl.currency));
  select coalesce(display_name, 'A student') into who from public.profiles where id = auth.uid();
  insert into public.notifications(user_id, title, body)
  select distinct ur.user_id, 'New subscription request', format('%s requested the %s plan (%s %s). Reference %s. Open Payments to check the proof.', who, pl.name, to_char(pl.price_cents / 100.0, 'FM999990.00'), pl.currency, trim(p_reference))
  from public.user_roles ur join public.role_permissions rp on rp.role = ur.role join public.profiles p on p.id = ur.user_id and p.status = 'active' where rp.permission in ('payments.write', '*');
  return v;
end $$;

create or replace function public.review_payment(p_payment uuid, p_action text, p_note text default null) returns text
language plpgsql security definer set search_path = public as $$
declare pay public.payments%rowtype; pl public.subscription_plans%rowtype; new_status public.payment_status; v_exp timestamptz; v_base timestamptz; v_life boolean; v_title text; v_body text; v_amt text;
begin
  if not public.has_permission('payments.write') then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into pay from public.payments where id = p_payment for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into pl from public.subscription_plans where id = pay.plan_id;
  v_amt := to_char(pay.amount_cents / 100.0, 'FM999990.00') || ' ' || pay.currency;
  if p_action = 'approve' then
    if pay.status <> 'pending' then raise exception 'only pending payments can be approved' using errcode = 'P0001'; end if;
    new_status := 'approved';
    if pl.grants_all_premium then
      v_life := exists (select 1 from public.user_entitlements where user_id = pay.user_id and scope = 'all_premium' and expires_at is null);
      v_base := coalesce((select max(expires_at) from public.user_entitlements where user_id = pay.user_id and scope = 'all_premium' and expires_at > now()), now());   -- stacks on top of remaining time
      v_exp := case when pl.duration_days is null or v_life then null else v_base + make_interval(days => pl.duration_days) end;
      insert into public.user_entitlements(user_id, scope, source, expires_at) values (pay.user_id, 'all_premium', 'payment:' || pay.id, v_exp);
    end if;
    v_title := 'Congratulations! Your plan is approved';
    v_body := format('Your payment of %s for the %s plan was approved. %s You can now open every premium lesson, mock exam and resource. Thank you for choosing HanziLab!', v_amt, pl.name,
      case when v_exp is null then 'Premium access is active with no expiry date.' else format('Premium access is active until %s (%s days).', to_char(v_exp, 'YYYY-MM-DD'), pl.duration_days) end);
  elsif p_action = 'reject' then
    if pay.status <> 'pending' then raise exception 'only pending payments can be rejected' using errcode = 'P0001'; end if;
    new_status := 'rejected'; v_title := 'Payment not approved';
    v_body := format('We could not approve your payment of %s for the %s plan.%s You can submit a new payment from the Premium page, or contact support.', v_amt, pl.name, case when coalesce(p_note,'') <> '' then ' Reason: ' || p_note || '.' else '' end);
  elsif p_action = 'refund' then
    if pay.status <> 'approved' then raise exception 'only approved payments can be refunded' using errcode = 'P0001'; end if;
    new_status := 'refunded'; delete from public.user_entitlements where source = 'payment:' || pay.id;
    v_title := 'Payment refunded'; v_body := format('Your payment of %s for the %s plan was refunded and the premium access from it has ended.', v_amt, pl.name);
  else raise exception 'unknown action' using errcode = '22023'; end if;
  update public.payments set status = new_status, reviewed_by = auth.uid(), reviewed_at = now(), review_note = left(p_note, 500), admin_seen = true where id = pay.id;
  insert into public.notifications(user_id, title, body) values (pay.user_id, v_title, v_body);
  insert into public.admin_audit_logs(actor_id, action, target_type, target_id, details) values (auth.uid(), 'payment.' || p_action, 'payment', pay.id::text, jsonb_build_object('user', pay.user_id, 'amount_cents', pay.amount_cents));
  return new_status::text;
end $$;

create function public.mark_payment_seen(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin if not public.has_permission('payments.read') then raise exception 'forbidden' using errcode = '42501'; end if; update public.payments set admin_seen = true where id = p_id; end $$;

create function public.admin_payment_detail(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.payments%rowtype; pl public.subscription_plans%rowtype; pr public.profiles%rowtype; em text; r jsonb;
begin
  if not public.has_permission('payments.read') then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into p from public.payments where id = p_id; if not found then return null; end if;
  select * into pl from public.subscription_plans where id = p.plan_id; select * into pr from public.profiles where id = p.user_id; select email::text into em from auth.users where id = p.user_id;
  r := jsonb_build_object('payment', to_jsonb(p), 'plan', to_jsonb(pl),
    'user', jsonb_build_object('id', pr.id, 'student_no', pr.student_no, 'display_name', pr.display_name, 'email', em, 'status', pr.status, 'country', pr.country, 'joined', pr.created_at),
    'amount_matches_plan', p.amount_cents = pl.price_cents, 'has_proof', coalesce(p.proof_path, '') <> '', 'premium_now', exists (select 1 from public.user_entitlements e where e.user_id = p.user_id and e.scope = 'all_premium' and (e.expires_at is null or e.expires_at > now())),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'amount_cents', x.amount_cents, 'currency', x.currency, 'status', x.status, 'created_at', x.created_at) order by x.created_at desc), '[]') from public.payments x where x.user_id = p.user_id and x.id <> p.id));
  return r;
end $$;

create function public.admin_list_subscriptions(p_status text default null)
returns table (ent_id uuid, user_id uuid, student_no bigint, display_name text, email text, plan_name text, source text, starts timestamptz, expires_at timestamptz, status text, payment_id uuid)
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_permission('payments.read') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select e.id, e.user_id, pr.student_no, pr.display_name, u.email::text, pl.name, e.source, e.created_at, e.expires_at,
         case when e.expires_at is null then 'lifetime' when e.expires_at > now() then 'active' else 'expired' end, pay.id
  from public.user_entitlements e join public.profiles pr on pr.id = e.user_id join auth.users u on u.id = e.user_id
  left join public.payments pay on e.source = 'payment:' || pay.id::text left join public.subscription_plans pl on pl.id = pay.plan_id
  where e.scope = 'all_premium' and (coalesce(p_status,'') = '' or (p_status = 'active' and (e.expires_at is null or e.expires_at > now())) or (p_status = 'expired' and e.expires_at <= now()))
  order by e.created_at desc limit 300;
end $$;

create function public.admin_extend_subscription(p_ent uuid, p_days int) returns void language plpgsql security definer set search_path = public as $$
declare uid uuid; exp timestamptz;
begin
  if not public.has_permission('payments.write') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_days not between 1 and 3650 then raise exception 'bad days' using errcode = '22023'; end if;
  update public.user_entitlements set expires_at = greatest(expires_at, now()) + make_interval(days => p_days) where id = p_ent and scope = 'all_premium' and expires_at is not null returning user_id, expires_at into uid, exp;
  if uid is null then raise exception 'not found or has no expiry' using errcode = 'P0002'; end if;
  insert into public.notifications(user_id, title, body) values (uid, 'Your premium was extended', format('Your premium access was extended by %s days. It is now active until %s.', p_days, to_char(exp, 'YYYY-MM-DD')));
  insert into public.admin_audit_logs(actor_id, action, target_type, target_id, details) values (auth.uid(), 'subscription.extend', 'user', uid::text, jsonb_build_object('days', p_days));
end $$;

create function public.admin_revoke_subscription(p_ent uuid) returns void language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.has_permission('payments.write') then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.user_entitlements where id = p_ent and scope = 'all_premium' returning user_id into uid;
  if uid is null then raise exception 'not found' using errcode = 'P0002'; end if;
  insert into public.notifications(user_id, title, body) values (uid, 'Your premium access has ended', 'An administrator ended your premium access. Contact support if you think this is a mistake.');
  insert into public.admin_audit_logs(actor_id, action, target_type, target_id) values (auth.uid(), 'subscription.revoke', 'user', uid::text);
end $$;

create function public.admin_grant_premium(p_user uuid, p_days int default null) returns void language plpgsql security definer set search_path = public as $$
declare exp timestamptz := case when p_days is null then null else now() + make_interval(days => p_days) end;
begin
  if not public.has_permission('payments.write') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_days is not null and p_days not between 1 and 3650 then raise exception 'bad days' using errcode = '22023'; end if;
  insert into public.user_entitlements(user_id, scope, source, expires_at) values (p_user, 'all_premium', 'admin', exp);
  insert into public.notifications(user_id, title, body) values (p_user, 'Premium access granted', case when exp is null then 'An administrator gave you premium access with no expiry date.' else format('An administrator gave you premium access until %s (%s days).', to_char(exp, 'YYYY-MM-DD'), p_days) end);
  insert into public.admin_audit_logs(actor_id, action, target_type, target_id, details) values (auth.uid(), 'subscription.grant', 'user', p_user::text, jsonb_build_object('days', p_days));
end $$;

create function public.admin_user_detail(p_user uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare pr public.profiles%rowtype; em text;
begin
  if not public.has_permission('users.read') then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into pr from public.profiles where id = p_user; if not found then return null; end if; select email::text into em from auth.users where id = p_user;
  return jsonb_build_object(
    'profile', jsonb_build_object('id', pr.id, 'student_no', pr.student_no, 'display_name', pr.display_name, 'email', em, 'status', pr.status, 'country', pr.country, 'bio', pr.bio, 'timezone', pr.timezone, 'avatar_url', pr.avatar_url, 'learning_level', pr.learning_level, 'joined', pr.created_at,
      'last_seen', (select max(created_at) from public.page_views where user_id = p_user)),
    'roles', (select coalesce(jsonb_agg(role::text), '[]') from public.user_roles where user_id = p_user and role <> 'student'),
    'entitlements', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'source', source, 'starts', created_at, 'expires_at', expires_at) order by created_at desc), '[]') from public.user_entitlements where user_id = p_user and scope = 'all_premium'),
    'premium_now', exists (select 1 from public.user_entitlements e where e.user_id = p_user and e.scope = 'all_premium' and (e.expires_at is null or e.expires_at > now())),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'amount_cents', x.amount_cents, 'currency', x.currency, 'status', x.status, 'created_at', x.created_at) order by x.created_at desc), '[]') from public.payments x where x.user_id = p_user),
    'stats', jsonb_build_object('completed', (select count(*) from public.learning_progress where user_id = p_user and status = 'completed'), 'attempts', (select count(*) from public.exercise_attempts where user_id = p_user),
      'correct', (select count(*) from public.exercise_attempts where user_id = p_user and is_correct), 'bookmarks', (select count(*) from public.vocabulary_bookmarks where user_id = p_user),
      'notes', (select count(*) from public.user_notes where user_id = p_user), 'exams', (select count(*) from public.exam_attempts where user_id = p_user and submitted_at is not null),
      'support_chats', (select count(*) from public.support_conversations where user_id = p_user)));
end $$;

-- site_stats: add subscriptions and revenue
create or replace function public.site_stats() returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.has_permission('users.read') then raise exception 'forbidden' using errcode = '42501'; end if;
  select jsonb_build_object(
    'users_total', (select count(*) from public.profiles), 'users_suspended', (select count(*) from public.profiles where status = 'suspended'),
    'new_7d', (select count(*) from public.profiles where created_at > now() - interval '7 days'), 'new_30d', (select count(*) from public.profiles where created_at > now() - interval '30 days'),
    'active_1d', (select count(distinct user_id) from public.page_views where user_id is not null and created_at > now() - interval '1 day'),
    'active_7d', (select count(distinct user_id) from public.page_views where user_id is not null and created_at > now() - interval '7 days'),
    'active_30d', (select count(distinct user_id) from public.page_views where user_id is not null and created_at > now() - interval '30 days'),
    'views_today', (select count(*) from public.page_views where created_at >= date_trunc('day', now())), 'views_30d', (select count(*) from public.page_views where created_at > now() - interval '30 days'),
    'premium', (select count(distinct user_id) from public.user_entitlements where scope = 'all_premium' and (expires_at is null or expires_at > now())),
    'expiring_7d', (select count(*) from public.user_entitlements where scope = 'all_premium' and expires_at > now() and expires_at < now() + interval '7 days'),
    'chapters_published', (select count(*) from public.chapters where status = 'published'), 'chapters_total', (select count(*) from public.chapters),
    'attempts_7d', (select count(*) from public.exercise_attempts where created_at > now() - interval '7 days'), 'exam_attempts_7d', (select count(*) from public.exam_attempts where started_at > now() - interval '7 days'),
    'pending_payments', (select count(*) from public.payments where status = 'pending'), 'unseen_payments', (select count(*) from public.payments where status = 'pending' and not admin_seen),
    'open_support', (select count(*) from public.support_conversations where status <> 'resolved'),
    'revenue', (select coalesce(jsonb_agg(jsonb_build_object('currency', currency, 'total_cents', t, 'last_30d_cents', t30)), '[]') from (select currency, sum(amount_cents) t, sum(amount_cents) filter (where reviewed_at > now() - interval '30 days') t30 from public.payments where status = 'approved' group by currency) x),
    'views_14d', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'views', coalesce(v.n,0), 'users', coalesce(v.u,0)) order by d), '[]') from generate_series(current_date - 13, current_date, '1 day') d left join (select created_at::date as day, count(*) n, count(distinct user_id) u from public.page_views where created_at > now() - interval '15 days' group by 1) v on v.day = d::date),
    'signups_14d', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'count', coalesce(s.n,0)) order by d), '[]') from generate_series(current_date - 13, current_date, '1 day') d left join (select created_at::date as day, count(*) n from public.profiles where created_at > now() - interval '15 days' group by 1) s on s.day = d::date),
    'top_paths', (select coalesce(jsonb_agg(jsonb_build_object('path', path, 'views', n)), '[]') from (select path, count(*) n from public.page_views where created_at > now() - interval '30 days' group by path order by n desc limit 8) t)
  ) into r;
  return r;
end $$;

-- ───────── Grants for new functions ─────────
revoke all on function public.premium_enabled(), public.submit_manual_payment(uuid,text,text,text,date,text,text), public.mark_payment_seen(uuid), public.admin_payment_detail(uuid), public.admin_list_subscriptions(text),
  public.admin_extend_subscription(uuid,int), public.admin_revoke_subscription(uuid), public.admin_grant_premium(uuid,int), public.admin_user_detail(uuid) from public, anon, authenticated;
grant execute on function public.premium_enabled() to anon, authenticated;
grant execute on function public.submit_manual_payment(uuid,text,text,text,date,text,text), public.mark_payment_seen(uuid), public.admin_payment_detail(uuid), public.admin_list_subscriptions(text),
  public.admin_extend_subscription(uuid,int), public.admin_revoke_subscription(uuid), public.admin_grant_premium(uuid,int), public.admin_user_detail(uuid) to authenticated;

-- ───────── Storage buckets and policies (no service key needed for uploads) ─────────
do $$ begin
  if to_regclass('storage.objects') is not null then
    insert into storage.buckets(id, name, public) values ('avatars','avatars',true), ('resources','resources',false), ('payment-proofs','payment-proofs',false) on conflict (id) do nothing;
    create policy avatars_read on storage.objects for select to anon, authenticated using (bucket_id = 'avatars');
    create policy avatars_insert on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
    create policy avatars_update on storage.objects for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
    create policy avatars_delete on storage.objects for delete to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
    create policy proofs_insert on storage.objects for insert to authenticated with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text);
    create policy proofs_read on storage.objects for select to authenticated using (bucket_id = 'payment-proofs' and ((storage.foldername(name))[1] = auth.uid()::text or public.has_permission('payments.read')));
    create policy resources_staff_write on storage.objects for insert to authenticated with check (bucket_id = 'resources' and public.has_permission('resources.write'));
    create policy resources_staff_delete on storage.objects for delete to authenticated using (bucket_id = 'resources' and public.has_permission('resources.write'));
    create policy resources_read on storage.objects for select to authenticated using (bucket_id = 'resources' and (public.has_permission('resources.write') or exists (select 1 from public.resources r where r.storage_path = name)));
  end if;
end $$;
