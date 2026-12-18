-- HanziLab 0001_core: roles, content, student data, entitlements, comms, audit, settings.
-- Payments, support chat and mock exams are deliberately left for later migrations.
create extension if not exists pgcrypto;

create type public.app_role as enum ('super_admin','admin','content_manager','support_agent','student');
create type public.content_status as enum ('draft','published','archived');
create type public.access_type as enum ('free','premium');
create type public.account_status as enum ('active','suspended');

create function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ───────── Users, roles, permissions ─────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  learning_level smallint check (learning_level between 1 and 9),
  preferred_language text not null default 'en' check (preferred_language in ('en','bn','zh')),
  learning_goals text,
  status public.account_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);
create table public.role_permissions (
  role public.app_role not null,
  permission text not null,
  primary key (role, permission)
);
insert into public.role_permissions(role, permission) values
 ('super_admin','*'),
 ('admin','users.read'),('admin','users.write'),('admin','content.read'),('admin','content.write'),('admin','content.publish'),
 ('admin','resources.write'),('admin','announcements.write'),('admin','notifications.write'),('admin','settings.read'),('admin','settings.write'),('admin','audit.read'),
 ('content_manager','content.read'),('content_manager','content.write'),('content_manager','resources.write'),('content_manager','announcements.write'),
 ('support_agent','users.read'),('support_agent','support.write');

-- Authorization helpers (SECURITY DEFINER so RLS on user_roles cannot recurse)
create function public.has_role(p_role public.app_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = p_role)
$$;
create function public.has_permission(p_perm text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_roles ur join public.role_permissions rp on rp.role = ur.role
    where ur.user_id = auth.uid() and rp.permission in (p_perm, '*')
  ) and exists (select 1 from public.profiles where id = auth.uid() and status = 'active')
$$;
create function public.is_active_user() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'active')
$$;

-- New auth user -> profile + student role (the ONLY automatic role)
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, display_name) values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)));
  insert into public.user_roles(user_id, role) values (new.id, 'student');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ───────── Courses & chapters ─────────
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  language text not null default 'Chinese',
  level smallint,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  content_key text not null unique,
  course_id uuid not null references public.courses(id) on delete cascade,
  number int not null,
  title_zh text,
  title_en text,
  description text,
  status public.content_status not null default 'draft',
  access_type public.access_type not null default 'premium',
  estimated_minutes int,
  section_order jsonb not null default '["learning_objectives","warm_up","vocabulary","texts","language_points","exercises","summary"]',
  completion_rules jsonb not null default '{"min_exercise_score_pct":60}',
  content_extra jsonb not null default '{}',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (course_id, number)
);
create trigger chapters_updated before update on public.chapters for each row execute function public.set_updated_at();

create table public.chapter_versions (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  version int not null,
  payload jsonb not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (chapter_id, version)
);

-- ───────── Learning content (stable content_key per chapter) ─────────
create table public.vocabulary (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  content_key text not null,
  word text not null, pinyin text not null, meaning_en text not null, meaning_bn text,
  part_of_speech text, audio_path text,
  examples jsonb not null default '[]', tags text[] not null default '{}',
  difficulty smallint check (difficulty between 1 and 5), notes text,
  sort_order int not null default 0, is_active boolean not null default true,
  unique (chapter_id, content_key)
);
create index on public.vocabulary(chapter_id, sort_order);

create table public.passages (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  content_key text not null,
  kind text not null check (kind in ('reading','dialogue')),
  title text, audio_path text,
  sort_order int not null default 0, is_active boolean not null default true,
  unique (chapter_id, content_key)
);
create table public.passage_lines (
  id uuid primary key default gen_random_uuid(),
  passage_id uuid not null references public.passages(id) on delete cascade,
  content_key text not null,
  speaker text, chinese text not null, pinyin text,
  translation_en text, translation_bn text, audio_path text,
  sort_order int not null default 0,
  unique (passage_id, content_key)
);
create index on public.passage_lines(passage_id, sort_order);

create table public.language_points (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  content_key text not null,
  title text not null, structure text, explanation_en text, explanation_bn text,
  examples jsonb not null default '[]', common_mistakes jsonb not null default '[]',
  sort_order int not null default 0, is_active boolean not null default true,
  unique (chapter_id, content_key)
);

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  content_key text not null,
  type text not null check (type in ('multiple_choice','true_false','fill_blank','sentence_order','matching')),
  question text not null,
  options jsonb not null default '[]',
  config jsonb not null default '{}',
  points int not null default 1 check (points > 0),
  sort_order int not null default 0, is_active boolean not null default true,
  unique (chapter_id, content_key)
);
create table public.exercise_keys (
  exercise_id uuid primary key references public.exercises(id) on delete cascade,
  correct_answer jsonb not null,
  explanation text
);

-- ───────── Student activity (private per user) ─────────
create table public.learning_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  status text not null default 'in_progress' check (status in ('in_progress','completed')),
  sections_done text[] not null default '{}',
  best_score_pct numeric,
  last_viewed_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (user_id, chapter_id)
);
create table public.vocabulary_bookmarks (
  user_id uuid not null references auth.users(id) on delete cascade,
  vocabulary_id uuid not null references public.vocabulary(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, vocabulary_id)
);
create table public.vocabulary_notes (
  user_id uuid not null references auth.users(id) on delete cascade,
  vocabulary_id uuid not null references public.vocabulary(id) on delete cascade,
  note text not null check (length(note) <= 2000),
  updated_at timestamptz not null default now(),
  primary key (user_id, vocabulary_id)
);
create table public.exercise_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  answer jsonb, is_correct boolean not null, score numeric not null,
  created_at timestamptz not null default now()
);
create index on public.exercise_attempts(user_id, exercise_id);

-- ───────── Access control: plans & entitlements ─────────
create table public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique, name text not null,
  price_cents int not null default 0 check (price_cents >= 0),
  currency text not null default 'USD',
  duration_days int, grants_all_premium boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.user_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scope text not null check (scope in ('all_premium','chapter')),
  chapter_id uuid references public.chapters(id) on delete cascade,
  source text not null default 'admin',
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  check ((scope = 'chapter') = (chapter_id is not null))
);
create index on public.user_entitlements(user_id);

create function public.can_access_chapter(p_chapter uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.chapters c where c.id = p_chapter and (
      public.has_permission('content.read')
      or (c.status = 'published' and (
            c.access_type = 'free'
            or exists (select 1 from public.user_entitlements e
                       where e.user_id = auth.uid() and (e.expires_at is null or e.expires_at > now())
                         and (e.scope = 'all_premium' or (e.scope = 'chapter' and e.chapter_id = c.id)))))))
$$;

-- ───────── Communication, audit, settings ─────────
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null, body text not null,
  audience text not null default 'all' check (audience in ('all','free','premium')),
  is_published boolean not null default false,
  publish_at timestamptz not null default now(), expires_at timestamptz,
  created_by uuid references auth.users(id), created_at timestamptz not null default now()
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null, body text, read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications(user_id, created_at desc);
create table public.admin_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id), action text not null,
  target_type text, target_id text, details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create table public.platform_settings (
  key text primary key, value jsonb not null,
  is_public boolean not null default false,
  updated_by uuid references auth.users(id), updated_at timestamptz not null default now()
);

create function public.log_admin_action(p_action text, p_target_type text, p_target_id text, p_details jsonb default '{}')
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.user_roles where user_id = auth.uid() and role <> 'student') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.admin_audit_logs(actor_id, action, target_type, target_id, details)
  values (auth.uid(), p_action, p_target_type, p_target_id, p_details);
end $$;

-- ───────── Server-side answer checking & chapter completion ─────────
create function public.check_exercise(p_exercise uuid, p_answer jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ex public.exercises%rowtype; k public.exercise_keys%rowtype; ok boolean;
begin
  if auth.uid() is null or not public.is_active_user() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into ex from public.exercises where id = p_exercise and is_active;
  if not found or not public.can_access_chapter(ex.chapter_id) then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into k from public.exercise_keys where exercise_id = p_exercise;
  ok := (k.correct_answer = p_answer);
  insert into public.exercise_attempts(user_id, exercise_id, answer, is_correct, score)
  values (auth.uid(), p_exercise, p_answer, ok, case when ok then ex.points else 0 end);
  return jsonb_build_object('correct', ok, 'score', case when ok then ex.points else 0 end, 'explanation', k.explanation);
end $$;

create function public.complete_chapter(p_chapter uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare total numeric; earned numeric; need numeric; missing int; ch public.chapters%rowtype; pct numeric;
begin
  if auth.uid() is null or not public.is_active_user() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into ch from public.chapters where id = p_chapter;
  if not found or not public.can_access_chapter(p_chapter) then raise exception 'not found' using errcode = 'P0002'; end if;
  need := coalesce((ch.completion_rules->>'min_exercise_score_pct')::numeric, 60);
  select coalesce(sum(points),0) into total from public.exercises where chapter_id = p_chapter and is_active;
  select count(*) into missing from public.exercises e
    where e.chapter_id = p_chapter and e.is_active
      and not exists (select 1 from public.exercise_attempts a where a.exercise_id = e.id and a.user_id = auth.uid());
  select coalesce(sum(best),0) into earned from (
    select max(a.score) best from public.exercise_attempts a join public.exercises e on e.id = a.exercise_id
    where a.user_id = auth.uid() and e.chapter_id = p_chapter and e.is_active group by a.exercise_id) s;
  pct := case when total = 0 then 100 else round(earned * 100 / total, 1) end;
  if missing > 0 or pct < need then
    return jsonb_build_object('completed', false, 'score_pct', pct, 'required_pct', need, 'unanswered', missing);
  end if;
  insert into public.learning_progress(user_id, chapter_id, status, best_score_pct, completed_at)
  values (auth.uid(), p_chapter, 'completed', pct, now())
  on conflict (user_id, chapter_id) do update set status = 'completed', best_score_pct = pct, completed_at = now(), last_viewed_at = now();
  return jsonb_build_object('completed', true, 'score_pct', pct, 'required_pct', need, 'unanswered', 0);
end $$;

-- ───────── Transactional chapter import ─────────
create function public._import_lines(p_passage uuid, p_lines jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.passage_lines(passage_id, content_key, speaker, chinese, pinyin, translation_en, translation_bn, audio_path, sort_order)
  select p_passage, e->>'id', e->>'speaker', e->>'chinese', e->>'pinyin', e->>'translation_en', e->>'translation_bn', e->>'audio_url', (o-1)::int
  from jsonb_array_elements(coalesce(p_lines,'[]')) with ordinality as t(e,o)
  on conflict (passage_id, content_key) do update set speaker = excluded.speaker, chinese = excluded.chinese, pinyin = excluded.pinyin,
    translation_en = excluded.translation_en, translation_bn = excluded.translation_bn, audio_path = excluded.audio_path, sort_order = excluded.sort_order;
  delete from public.passage_lines where passage_id = p_passage
    and content_key <> all (array(select e->>'id' from jsonb_array_elements(coalesce(p_lines,'[]')) e));
end $$;

create function public.import_chapter(p jsonb, p_publish boolean default false, p_confirm_overwrite boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_course uuid; v_ch uuid; v_old public.chapters%rowtype; v_ver int; rec record; v_pid uuid; v_ex uuid; v_key text := p #>> '{chapter,id}';
begin
  if not public.has_permission('content.write') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_publish and not public.has_permission('content.publish') then raise exception 'forbidden: publish' using errcode = '42501'; end if;
  if v_key is null then raise exception 'chapter.id is required'; end if;

  select * into v_old from public.chapters where content_key = v_key;
  if found and v_old.status = 'published' and not p_confirm_overwrite then
    raise exception 'chapter % is published; set p_confirm_overwrite to replace it', v_key using errcode = 'P0001';
  end if;

  insert into public.courses(code, title, language, level)
  values (p #>> '{course,code}', p #>> '{course,title}', coalesce(p #>> '{course,language}', 'Chinese'), nullif(p #>> '{course,level}','')::smallint)
  on conflict (code) do update set title = excluded.title, language = excluded.language, level = excluded.level
  returning id into v_course;

  insert into public.chapters(content_key, course_id, number, title_zh, title_en, description, status, access_type, estimated_minutes, content_extra, published_at)
  values (v_key, v_course, (p #>> '{chapter,number}')::int, p #>> '{chapter,title_zh}', p #>> '{chapter,title_en}', p #>> '{chapter,description}',
          case when p_publish then 'published' else 'draft' end::public.content_status,
          coalesce(p #>> '{chapter,access_type}', 'premium')::public.access_type,
          nullif(p #>> '{chapter,estimated_minutes}','')::int,
          jsonb_build_object('learning_objectives', coalesce(p->'learning_objectives','[]'), 'warm_up', coalesce(p->'warm_up','{}'),
                             'activities', coalesce(p->'activities','[]'), 'resources', coalesce(p->'resources','[]'), 'summary', coalesce(p->'summary','{}')),
          case when p_publish then now() end)
  on conflict (content_key) do update set course_id = excluded.course_id, number = excluded.number, title_zh = excluded.title_zh, title_en = excluded.title_en,
    description = excluded.description, status = excluded.status, access_type = excluded.access_type, estimated_minutes = excluded.estimated_minutes,
    content_extra = excluded.content_extra, published_at = case when excluded.status = 'published' then coalesce(public.chapters.published_at, now()) end
  returning id into v_ch;

  select coalesce(max(version),0) + 1 into v_ver from public.chapter_versions where chapter_id = v_ch;
  insert into public.chapter_versions(chapter_id, version, payload, created_by) values (v_ch, v_ver, p, auth.uid());

  insert into public.vocabulary(chapter_id, content_key, word, pinyin, meaning_en, meaning_bn, part_of_speech, audio_path, examples, tags, difficulty, notes, sort_order, is_active)
  select v_ch, e->>'id', e->>'word', e->>'pinyin', e->>'meaning_en', e->>'meaning_bn', e->>'part_of_speech', e->>'audio_url',
         coalesce(e->'examples','[]'), array(select jsonb_array_elements_text(coalesce(e->'tags','[]'))), nullif(e->>'difficulty','')::smallint, e->>'notes', (o-1)::int, true
  from jsonb_array_elements(coalesce(p->'vocabulary','[]')) with ordinality as t(e,o)
  on conflict (chapter_id, content_key) do update set word = excluded.word, pinyin = excluded.pinyin, meaning_en = excluded.meaning_en, meaning_bn = excluded.meaning_bn,
    part_of_speech = excluded.part_of_speech, audio_path = excluded.audio_path, examples = excluded.examples, tags = excluded.tags,
    difficulty = excluded.difficulty, notes = excluded.notes, sort_order = excluded.sort_order, is_active = true;
  update public.vocabulary set is_active = false where chapter_id = v_ch
    and content_key <> all (array(select e->>'id' from jsonb_array_elements(coalesce(p->'vocabulary','[]')) e));

  for rec in select e, o from jsonb_array_elements(coalesce(p->'texts','[]')) with ordinality as t(e,o) loop
    insert into public.passages(chapter_id, content_key, kind, title, audio_path, sort_order, is_active)
    values (v_ch, rec.e->>'id', 'reading', rec.e->>'title', rec.e->>'audio_url', rec.o::int, true)
    on conflict (chapter_id, content_key) do update set kind = 'reading', title = excluded.title, audio_path = excluded.audio_path, sort_order = excluded.sort_order, is_active = true
    returning id into v_pid;
    perform public._import_lines(v_pid, rec.e->'content');
  end loop;
  for rec in select e, o from jsonb_array_elements(coalesce(p->'dialogues','[]')) with ordinality as t(e,o) loop
    insert into public.passages(chapter_id, content_key, kind, title, audio_path, sort_order, is_active)
    values (v_ch, rec.e->>'id', 'dialogue', rec.e->>'title', rec.e->>'audio_url', 1000 + rec.o::int, true)
    on conflict (chapter_id, content_key) do update set kind = 'dialogue', title = excluded.title, audio_path = excluded.audio_path, sort_order = excluded.sort_order, is_active = true
    returning id into v_pid;
    perform public._import_lines(v_pid, rec.e->'lines');
  end loop;
  update public.passages set is_active = false where chapter_id = v_ch and content_key <> all (array(
    select e->>'id' from jsonb_array_elements(coalesce(p->'texts','[]')) e union all select e->>'id' from jsonb_array_elements(coalesce(p->'dialogues','[]')) e));

  insert into public.language_points(chapter_id, content_key, title, structure, explanation_en, explanation_bn, examples, common_mistakes, sort_order, is_active)
  select v_ch, e->>'id', e->>'title', e->>'structure', e->>'explanation_en', e->>'explanation_bn', coalesce(e->'examples','[]'), coalesce(e->'common_mistakes','[]'), (o-1)::int, true
  from jsonb_array_elements(coalesce(p->'language_points','[]')) with ordinality as t(e,o)
  on conflict (chapter_id, content_key) do update set title = excluded.title, structure = excluded.structure, explanation_en = excluded.explanation_en,
    explanation_bn = excluded.explanation_bn, examples = excluded.examples, common_mistakes = excluded.common_mistakes, sort_order = excluded.sort_order, is_active = true;
  update public.language_points set is_active = false where chapter_id = v_ch
    and content_key <> all (array(select e->>'id' from jsonb_array_elements(coalesce(p->'language_points','[]')) e));

  for rec in select e, o from jsonb_array_elements(coalesce(p->'exercises','[]')) with ordinality as t(e,o) loop
    insert into public.exercises(chapter_id, content_key, type, question, options, config, points, sort_order, is_active)
    values (v_ch, rec.e->>'id', rec.e->>'type', rec.e->>'question', coalesce(rec.e->'options','[]'),
            rec.e - 'id' - 'type' - 'question' - 'options' - 'correct_answer' - 'explanation', coalesce(nullif(rec.e->>'points','')::int, 1), (rec.o-1)::int, true)
    on conflict (chapter_id, content_key) do update set type = excluded.type, question = excluded.question, options = excluded.options,
      config = excluded.config, points = excluded.points, sort_order = excluded.sort_order, is_active = true
    returning id into v_ex;
    insert into public.exercise_keys(exercise_id, correct_answer, explanation)
    values (v_ex, coalesce(rec.e->'correct_answer', 'null'::jsonb), rec.e->>'explanation')
    on conflict (exercise_id) do update set correct_answer = excluded.correct_answer, explanation = excluded.explanation;
  end loop;
  update public.exercises set is_active = false where chapter_id = v_ch
    and content_key <> all (array(select e->>'id' from jsonb_array_elements(coalesce(p->'exercises','[]')) e));

  insert into public.admin_audit_logs(actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'chapter.import', 'chapter', v_key, jsonb_build_object('version', v_ver, 'published', p_publish));
  return jsonb_build_object('chapter_id', v_ch, 'version', v_ver, 'status', case when p_publish then 'published' else 'draft' end);
end $$;

-- ───────── Row Level Security ─────────
do $$ declare t text; begin
  for t in select unnest(array['profiles','user_roles','role_permissions','courses','chapters','chapter_versions','vocabulary','passages','passage_lines',
    'language_points','exercises','exercise_keys','learning_progress','vocabulary_bookmarks','vocabulary_notes','exercise_attempts','subscription_plans',
    'user_entitlements','announcements','notifications','admin_audit_logs','platform_settings']) loop
    execute format('alter table public.%I enable row level security', t);
  end loop; end $$;

create policy profiles_read on public.profiles for select to authenticated using (id = auth.uid() or public.has_permission('users.read'));
create policy profiles_update_own on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy roles_read on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_permission('users.read'));
create policy roles_write on public.user_roles for all to authenticated
  using (public.has_permission('roles.write') and (role <> 'super_admin' or public.has_role('super_admin')))
  with check (public.has_permission('roles.write') and (role <> 'super_admin' or public.has_role('super_admin')));
create policy perms_read on public.role_permissions for select to authenticated using (public.has_permission('users.read'));
create policy perms_write on public.role_permissions for all to authenticated using (public.has_role('super_admin')) with check (public.has_role('super_admin'));

create policy courses_read on public.courses for select to anon, authenticated using (is_published or public.has_permission('content.read'));
create policy courses_write on public.courses for all to authenticated using (public.has_permission('content.write')) with check (public.has_permission('content.write'));
create policy chapters_read on public.chapters for select to anon, authenticated using (status = 'published' or public.has_permission('content.read'));
create policy chapters_write on public.chapters for all to authenticated using (public.has_permission('content.write')) with check (public.has_permission('content.write'));
create policy versions_read on public.chapter_versions for select to authenticated using (public.has_permission('content.read'));

create policy vocab_read on public.vocabulary for select to anon, authenticated using ((is_active and public.can_access_chapter(chapter_id)) or public.has_permission('content.read'));
create policy vocab_write on public.vocabulary for all to authenticated using (public.has_permission('content.write')) with check (public.has_permission('content.write'));
create policy passages_read on public.passages for select to anon, authenticated using ((is_active and public.can_access_chapter(chapter_id)) or public.has_permission('content.read'));
create policy passages_write on public.passages for all to authenticated using (public.has_permission('content.write')) with check (public.has_permission('content.write'));
create policy lines_read on public.passage_lines for select to anon, authenticated using (
  exists (select 1 from public.passages p where p.id = passage_id and ((p.is_active and public.can_access_chapter(p.chapter_id)) or public.has_permission('content.read'))));
create policy lines_write on public.passage_lines for all to authenticated using (public.has_permission('content.write')) with check (public.has_permission('content.write'));
create policy lp_read on public.language_points for select to anon, authenticated using ((is_active and public.can_access_chapter(chapter_id)) or public.has_permission('content.read'));
create policy lp_write on public.language_points for all to authenticated using (public.has_permission('content.write')) with check (public.has_permission('content.write'));
create policy ex_read on public.exercises for select to anon, authenticated using ((is_active and public.can_access_chapter(chapter_id)) or public.has_permission('content.read'));
create policy ex_write on public.exercises for all to authenticated using (public.has_permission('content.write')) with check (public.has_permission('content.write'));
create policy exkeys_staff on public.exercise_keys for select to authenticated using (public.has_permission('content.read'));
create policy exkeys_write on public.exercise_keys for all to authenticated using (public.has_permission('content.write')) with check (public.has_permission('content.write'));

create policy progress_read on public.learning_progress for select to authenticated using (user_id = auth.uid() or public.has_permission('users.read'));
create policy progress_ins on public.learning_progress for insert to authenticated with check (user_id = auth.uid() and status <> 'completed' and public.is_active_user());
create policy progress_upd on public.learning_progress for update to authenticated using (user_id = auth.uid() and status <> 'completed') with check (user_id = auth.uid() and status <> 'completed');
create policy bm_all on public.vocabulary_bookmarks for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_active_user());
create policy notes_all on public.vocabulary_notes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_active_user());
create policy attempts_read on public.exercise_attempts for select to authenticated using (user_id = auth.uid());

create policy plans_read on public.subscription_plans for select to anon, authenticated using (is_active or public.has_permission('settings.read'));
create policy plans_write on public.subscription_plans for all to authenticated using (public.has_permission('settings.write')) with check (public.has_permission('settings.write'));
create policy ent_read on public.user_entitlements for select to authenticated using (user_id = auth.uid() or public.has_permission('users.read'));
create policy ent_write on public.user_entitlements for all to authenticated using (public.has_permission('users.write')) with check (public.has_permission('users.write'));

create policy ann_read on public.announcements for select to anon, authenticated using (
  (is_published and publish_at <= now() and (expires_at is null or expires_at > now())) or public.has_permission('announcements.write'));
create policy ann_write on public.announcements for all to authenticated using (public.has_permission('announcements.write')) with check (public.has_permission('announcements.write'));
create policy notif_read on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notif_mark on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_send on public.notifications for insert to authenticated with check (public.has_permission('notifications.write'));
create policy audit_read on public.admin_audit_logs for select to authenticated using (public.has_permission('audit.read'));
create policy settings_read on public.platform_settings for select to anon, authenticated using (is_public or public.has_permission('settings.read'));
create policy settings_write on public.platform_settings for all to authenticated using (public.has_permission('settings.write')) with check (public.has_permission('settings.write'));

-- ───────── Grants (default-deny, then explicit) ─────────
-- Account status changes and role bootstrap run with the service role on the server, never from the browser.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant usage on schema public to anon, authenticated;

grant select on public.courses, public.chapters, public.vocabulary, public.passages, public.passage_lines, public.language_points,
  public.exercises, public.announcements, public.platform_settings, public.subscription_plans to anon, authenticated;
grant insert, update, delete on public.courses, public.chapters, public.vocabulary, public.passages, public.passage_lines, public.language_points,
  public.exercises, public.exercise_keys, public.announcements, public.platform_settings, public.subscription_plans, public.user_entitlements,
  public.user_roles, public.role_permissions to authenticated;
grant select on public.chapter_versions, public.exercise_keys, public.admin_audit_logs, public.user_roles, public.role_permissions, public.user_entitlements,
  public.profiles, public.learning_progress, public.exercise_attempts, public.notifications, public.vocabulary_bookmarks, public.vocabulary_notes to authenticated;
grant update (display_name, avatar_url, learning_level, preferred_language, learning_goals) on public.profiles to authenticated;
grant insert, update on public.learning_progress to authenticated;
grant insert, update, delete on public.vocabulary_bookmarks, public.vocabulary_notes to authenticated;
grant insert on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

grant execute on function public.has_role(public.app_role), public.has_permission(text), public.is_active_user(), public.can_access_chapter(uuid),
  public.check_exercise(uuid, jsonb), public.complete_chapter(uuid), public.import_chapter(jsonb, boolean, boolean),
  public.log_admin_action(text, text, text, jsonb) to authenticated;
grant execute on function public.has_permission(text), public.can_access_chapter(uuid) to anon;
