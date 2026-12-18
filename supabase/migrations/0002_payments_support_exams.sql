-- HanziLab 0002: payments, support chat, mock exams, resources, notification fan-out, default settings.
insert into public.role_permissions(role, permission) values
 ('admin','payments.read'),('admin','payments.write'),('admin','support.write'),('admin','exams.write')
on conflict do nothing;
insert into public.role_permissions(role, permission) values ('content_manager','exams.write') on conflict do nothing;

create function public.has_premium() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_entitlements e where e.user_id = auth.uid() and e.scope = 'all_premium' and (e.expires_at is null or e.expires_at > now()))
$$;

-- ───────── Resources (files live in Supabase Storage, only metadata here) ─────────
create table public.resource_categories (id uuid primary key default gen_random_uuid(), name text not null unique);
create table public.resources (
  id uuid primary key default gen_random_uuid(),
  title text not null, description text,
  category_id uuid references public.resource_categories(id) on delete set null,
  chapter_id uuid references public.chapters(id) on delete set null,
  storage_path text not null, mime_type text, size_bytes bigint,
  access_type public.access_type not null default 'premium',
  allow_download boolean not null default true,
  is_published boolean not null default false,
  created_by uuid references auth.users(id), created_at timestamptz not null default now()
);
create index on public.resources(is_published, created_at desc);

-- ───────── Payments (provider-independent) ─────────
create type public.payment_status as enum ('pending','approved','rejected','refunded');
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references public.subscription_plans(id),
  amount_cents int not null check (amount_cents >= 0), currency text not null,
  method text not null, reference text not null, provider text not null default 'manual',
  status public.payment_status not null default 'pending',
  reviewed_by uuid references auth.users(id), reviewed_at timestamptz, review_note text,
  created_at timestamptz not null default now(),
  unique (provider, reference)
);
create index on public.payments(user_id, created_at desc);
create index on public.payments(status, created_at);
create table public.payment_events (   -- webhook idempotency log (written by server with the service role only)
  id bigint generated always as identity primary key,
  provider text not null, event_id text not null, payload jsonb not null,
  processed_at timestamptz not null default now(), unique (provider, event_id)
);

create function public.submit_manual_payment(p_plan uuid, p_method text, p_reference text) returns uuid
language plpgsql security definer set search_path = public as $$
declare pl public.subscription_plans%rowtype; v uuid;
begin
  if auth.uid() is null or not public.is_active_user() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into pl from public.subscription_plans where id = p_plan and is_active;
  if not found then raise exception 'plan not found' using errcode = 'P0002'; end if;
  if length(trim(coalesce(p_reference,''))) < 4 then raise exception 'reference too short' using errcode = '22023'; end if;
  insert into public.payments(user_id, plan_id, amount_cents, currency, method, reference)   -- amount comes from the plan, never from the client
  values (auth.uid(), pl.id, pl.price_cents, pl.currency, left(coalesce(p_method,'manual'), 40), trim(p_reference)) returning id into v;
  return v;
end $$;

create function public.review_payment(p_payment uuid, p_action text, p_note text default null) returns text
language plpgsql security definer set search_path = public as $$
declare pay public.payments%rowtype; pl public.subscription_plans%rowtype; new_status public.payment_status;
begin
  if not public.has_permission('payments.write') then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into pay from public.payments where id = p_payment for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_action = 'approve' then
    if pay.status <> 'pending' then raise exception 'only pending payments can be approved' using errcode = 'P0001'; end if;
    select * into pl from public.subscription_plans where id = pay.plan_id;
    new_status := 'approved';
    if pl.grants_all_premium then
      insert into public.user_entitlements(user_id, scope, source, expires_at)
      values (pay.user_id, 'all_premium', 'payment:' || pay.id, case when pl.duration_days is null then null else now() + make_interval(days => pl.duration_days) end);
    end if;
  elsif p_action = 'reject' then
    if pay.status <> 'pending' then raise exception 'only pending payments can be rejected' using errcode = 'P0001'; end if;
    new_status := 'rejected';
  elsif p_action = 'refund' then
    if pay.status <> 'approved' then raise exception 'only approved payments can be refunded' using errcode = 'P0001'; end if;
    new_status := 'refunded';
    delete from public.user_entitlements where source = 'payment:' || pay.id;
  else raise exception 'unknown action' using errcode = '22023'; end if;
  update public.payments set status = new_status, reviewed_by = auth.uid(), reviewed_at = now(), review_note = left(p_note, 500) where id = pay.id;
  insert into public.admin_audit_logs(actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'payment.' || p_action, 'payment', pay.id::text, jsonb_build_object('user', pay.user_id, 'amount_cents', pay.amount_cents));
  return new_status::text;
end $$;

-- ───────── Support chat ─────────
create table public.support_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null check (length(subject) between 1 and 200),
  status text not null default 'open' check (status in ('open','pending','resolved')),
  user_unread int not null default 0, staff_unread int not null default 0,
  last_message_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create index on public.support_conversations(user_id, last_message_at desc);
create index on public.support_conversations(status, last_message_at desc);
create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.support_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id), is_staff boolean not null,
  body text not null check (length(body) between 1 and 4000), created_at timestamptz not null default now()
);
create index on public.support_messages(conversation_id, created_at);

create function public.open_conversation(p_subject text, p_body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if auth.uid() is null or not public.is_active_user() then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.support_conversations(user_id, subject, staff_unread) values (auth.uid(), left(trim(p_subject),200), 1) returning id into v;
  insert into public.support_messages(conversation_id, sender_id, is_staff, body) values (v, auth.uid(), false, trim(p_body));
  return v;
end $$;

create function public.send_support_message(p_conv uuid, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare c public.support_conversations%rowtype; staff boolean := public.has_permission('support.write');
begin
  select * into c from public.support_conversations where id = p_conv;
  if not found or (not staff and c.user_id <> auth.uid()) or not public.is_active_user() then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.support_messages(conversation_id, sender_id, is_staff, body) values (p_conv, auth.uid(), staff, trim(p_body));
  update public.support_conversations set last_message_at = now(),
    status = case when staff then 'pending' else 'open' end,
    staff_unread = staff_unread + case when staff then 0 else 1 end,
    user_unread = user_unread + case when staff then 1 else 0 end where id = p_conv;
end $$;

create function public.mark_conversation_read(p_conv uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c public.support_conversations%rowtype;
begin
  select * into c from public.support_conversations where id = p_conv;
  if not found then return; end if;
  if public.has_permission('support.write') then update public.support_conversations set staff_unread = 0 where id = p_conv;
  elsif c.user_id = auth.uid() then update public.support_conversations set user_unread = 0 where id = p_conv; end if;
end $$;

create function public.set_conversation_status(p_conv uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_permission('support.write') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('open','pending','resolved') then raise exception 'bad status' using errcode = '22023'; end if;
  update public.support_conversations set status = p_status where id = p_conv;
end $$;

-- ───────── Notifications fan-out ─────────
create function public.send_notification(p_audience text, p_title text, p_body text, p_user uuid default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.has_permission('notifications.write') then raise exception 'forbidden' using errcode = '42501'; end if;
  if length(trim(coalesce(p_title,''))) = 0 then raise exception 'title required' using errcode = '22023'; end if;
  insert into public.notifications(user_id, title, body)
  select p.id, left(trim(p_title),200), left(p_body,2000) from public.profiles p where p.status = 'active' and (
    p_audience = 'all'
    or (p_audience = 'user' and p.id = p_user)
    or (p_audience = 'premium' and exists (select 1 from public.user_entitlements e where e.user_id = p.id and e.scope = 'all_premium' and (e.expires_at is null or e.expires_at > now())))
    or (p_audience = 'free' and not exists (select 1 from public.user_entitlements e where e.user_id = p.id and e.scope = 'all_premium' and (e.expires_at is null or e.expires_at > now()))));
  get diagnostics n = row_count;
  insert into public.admin_audit_logs(actor_id, action, target_type, details) values (auth.uid(), 'notification.send', 'notification', jsonb_build_object('audience', p_audience, 'count', n));
  return n;
end $$;

-- ───────── Mock exams (answers stay on the server) ─────────
create table public.exams (
  id uuid primary key default gen_random_uuid(),
  content_key text not null unique, title text not null, description text,
  duration_minutes int not null check (duration_minutes between 1 and 600),
  pass_pct int not null default 60 check (pass_pct between 0 and 100),
  status public.content_status not null default 'draft', access_type public.access_type not null default 'premium',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.exam_questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade, content_key text not null,
  type text not null check (type in ('multiple_choice','true_false','fill_blank','listening','reading','sentence_order')),
  prompt text not null, options jsonb not null default '[]', passage text, audio_path text,
  points int not null default 1 check (points > 0), sort_order int not null default 0, is_active boolean not null default true,
  unique (exam_id, content_key)
);
create table public.exam_question_keys (question_id uuid primary key references public.exam_questions(id) on delete cascade, correct_answer jsonb not null, explanation text);
create table public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(), deadline timestamptz not null, submitted_at timestamptz,
  answers jsonb not null default '{}', score numeric, total numeric, passed boolean
);
create index on public.exam_attempts(user_id, started_at desc);

create function public.can_access_exam(p_exam uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.exams e where e.id = p_exam and (public.has_permission('content.read') or (e.status = 'published' and auth.uid() is not null and (e.access_type = 'free' or public.has_premium()))))
$$;

create function public.import_exam(p jsonb, p_publish boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_exam uuid; v_key text := p->>'id'; rec record; v_q uuid;
begin
  if not public.has_permission('content.write') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_publish and not public.has_permission('content.publish') then raise exception 'forbidden: publish' using errcode = '42501'; end if;
  if v_key is null then raise exception 'exam id is required'; end if;
  insert into public.exams(content_key, title, description, duration_minutes, pass_pct, status, access_type)
  values (v_key, p->>'title', p->>'description', (p->>'duration_minutes')::int, coalesce((p->>'pass_pct')::int, 60),
          case when p_publish then 'published' else 'draft' end::public.content_status, coalesce(p->>'access_type','premium')::public.access_type)
  on conflict (content_key) do update set title = excluded.title, description = excluded.description, duration_minutes = excluded.duration_minutes,
    pass_pct = excluded.pass_pct, status = excluded.status, access_type = excluded.access_type, updated_at = now()
  returning id into v_exam;
  for rec in select e, o from jsonb_array_elements(coalesce(p->'questions','[]')) with ordinality as t(e,o) loop
    insert into public.exam_questions(exam_id, content_key, type, prompt, options, passage, audio_path, points, sort_order, is_active)
    values (v_exam, rec.e->>'id', rec.e->>'type', rec.e->>'prompt', coalesce(rec.e->'options','[]'), rec.e->>'passage', rec.e->>'audio_url', coalesce((rec.e->>'points')::int,1), rec.o::int, true)
    on conflict (exam_id, content_key) do update set type = excluded.type, prompt = excluded.prompt, options = excluded.options, passage = excluded.passage,
      audio_path = excluded.audio_path, points = excluded.points, sort_order = excluded.sort_order, is_active = true
    returning id into v_q;
    insert into public.exam_question_keys(question_id, correct_answer, explanation) values (v_q, coalesce(rec.e->'correct_answer','null'::jsonb), rec.e->>'explanation')
    on conflict (question_id) do update set correct_answer = excluded.correct_answer, explanation = excluded.explanation;
  end loop;
  update public.exam_questions set is_active = false where exam_id = v_exam
    and content_key <> all (array(select e->>'id' from jsonb_array_elements(coalesce(p->'questions','[]')) e));
  insert into public.admin_audit_logs(actor_id, action, target_type, target_id) values (auth.uid(), 'exam.import', 'exam', v_key);
  return jsonb_build_object('exam_id', v_exam, 'questions', jsonb_array_length(coalesce(p->'questions','[]')));
end $$;

create function public.start_exam(p_exam uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare e public.exams%rowtype; v uuid;
begin
  if auth.uid() is null or not public.is_active_user() or not public.can_access_exam(p_exam) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into e from public.exams where id = p_exam;
  select id into v from public.exam_attempts where exam_id = p_exam and user_id = auth.uid() and submitted_at is null and deadline > now() limit 1;
  if found then return v; end if;
  insert into public.exam_attempts(exam_id, user_id, deadline) values (p_exam, auth.uid(), now() + make_interval(mins => e.duration_minutes)) returning id into v;
  return v;
end $$;

create function public.save_exam_answers(p_attempt uuid, p_answers jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.exam_attempts set answers = coalesce(p_answers,'{}') where id = p_attempt and user_id = auth.uid() and submitted_at is null and deadline > now();
end $$;

create function public.submit_exam(p_attempt uuid, p_answers jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.exam_attempts%rowtype; ex public.exams%rowtype; ans jsonb; tot numeric; sc numeric; ok boolean; late boolean; review jsonb;
begin
  select * into a from public.exam_attempts where id = p_attempt and user_id = auth.uid() for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  if a.submitted_at is not null then raise exception 'already submitted' using errcode = 'P0001'; end if;
  select * into ex from public.exams where id = a.exam_id;
  late := now() > a.deadline + interval '30 seconds';
  ans := case when late then a.answers else coalesce(p_answers, a.answers) end;   -- answers sent after the deadline are ignored
  select coalesce(sum(q.points),0), coalesce(sum(case when ans -> q.content_key = k.correct_answer then q.points else 0 end),0)
    into tot, sc from public.exam_questions q join public.exam_question_keys k on k.question_id = q.id where q.exam_id = a.exam_id and q.is_active;
  ok := tot > 0 and sc * 100 / tot >= ex.pass_pct;
  update public.exam_attempts set submitted_at = now(), answers = ans, score = sc, total = tot, passed = ok where id = a.id;
  select coalesce(jsonb_agg(jsonb_build_object('id', q.content_key, 'prompt', q.prompt, 'your_answer', ans -> q.content_key, 'correct_answer', k.correct_answer,
           'correct', ans -> q.content_key = k.correct_answer, 'explanation', k.explanation) order by q.sort_order), '[]')
    into review from public.exam_questions q join public.exam_question_keys k on k.question_id = q.id where q.exam_id = a.exam_id and q.is_active;
  return jsonb_build_object('score', sc, 'total', tot, 'passed', ok, 'late', late, 'review', review);
end $$;

-- ───────── Default public settings ─────────
insert into public.platform_settings(key, value, is_public) values
 ('site_name','"HanziLab"',true),('hero_title','"Master Chinese, one lesson at a time."',true),
 ('hero_subtitle','"Interactive lessons, practical vocabulary, real dialogues and checked practice in one calm, structured place."',true),
 ('contact_email','""',true),('maintenance_mode','false',true)
on conflict do nothing;

-- ───────── RLS ─────────
do $$ declare t text; begin
  for t in select unnest(array['resource_categories','resources','payments','payment_events','support_conversations','support_messages','exams','exam_questions','exam_question_keys','exam_attempts']) loop
    execute format('alter table public.%I enable row level security', t);
  end loop; end $$;

create policy rescat_read on public.resource_categories for select to authenticated using (true);
create policy rescat_write on public.resource_categories for all to authenticated using (public.has_permission('resources.write')) with check (public.has_permission('resources.write'));
create policy res_read on public.resources for select to authenticated using (public.has_permission('resources.write') or (is_published and (access_type = 'free' or public.has_premium())));
create policy res_write on public.resources for all to authenticated using (public.has_permission('resources.write')) with check (public.has_permission('resources.write'));
create policy pay_read on public.payments for select to authenticated using (user_id = auth.uid() or public.has_permission('payments.read'));
create policy sc_read on public.support_conversations for select to authenticated using (user_id = auth.uid() or public.has_permission('support.write'));
create policy sm_read on public.support_messages for select to authenticated using (exists (select 1 from public.support_conversations c where c.id = conversation_id and (c.user_id = auth.uid() or public.has_permission('support.write'))));
create policy exams_read on public.exams for select to authenticated using (status = 'published' or public.has_permission('content.read'));
create policy eq_read on public.exam_questions for select to authenticated using ((is_active and public.can_access_exam(exam_id)) or public.has_permission('content.read'));
create policy ek_staff on public.exam_question_keys for select to authenticated using (public.has_permission('content.read'));
create policy ea_read on public.exam_attempts for select to authenticated using (user_id = auth.uid() or public.has_permission('content.read'));

-- ───────── Grants (default-deny) ─────────
revoke all on public.resource_categories, public.resources, public.payments, public.payment_events, public.support_conversations, public.support_messages,
  public.exams, public.exam_questions, public.exam_question_keys, public.exam_attempts from anon, authenticated;
revoke all on function public.has_premium(), public.submit_manual_payment(uuid,text,text), public.review_payment(uuid,text,text), public.open_conversation(text,text),
  public.send_support_message(uuid,text), public.mark_conversation_read(uuid), public.set_conversation_status(uuid,text), public.send_notification(text,text,text,uuid),
  public.can_access_exam(uuid), public.import_exam(jsonb,boolean), public.start_exam(uuid), public.save_exam_answers(uuid,jsonb), public.submit_exam(uuid,jsonb) from public, anon, authenticated;
grant select on public.resource_categories, public.resources, public.payments, public.support_conversations, public.support_messages, public.exams,
  public.exam_questions, public.exam_question_keys, public.exam_attempts to authenticated;
grant insert, update, delete on public.resource_categories, public.resources to authenticated;
grant execute on function public.has_premium(), public.submit_manual_payment(uuid,text,text), public.review_payment(uuid,text,text), public.open_conversation(text,text),
  public.send_support_message(uuid,text), public.mark_conversation_read(uuid), public.set_conversation_status(uuid,text), public.send_notification(text,text,text,uuid),
  public.can_access_exam(uuid), public.import_exam(jsonb,boolean), public.start_exam(uuid), public.save_exam_answers(uuid,jsonb), public.submit_exam(uuid,jsonb) to authenticated;
