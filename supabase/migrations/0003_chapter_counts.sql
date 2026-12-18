-- HanziLab 0003: denormalised counts so public chapter cards can show words / texts / exercises
-- (premium content rows are hidden from anonymous visitors by RLS, so they cannot be counted by the browser).
alter table public.chapters add column word_count int not null default 0, add column passage_count int not null default 0, add column exercise_count int not null default 0;

create function public.refresh_chapter_counts(p_chapter uuid) returns void language sql security definer set search_path = public as $$
  update public.chapters c set
    word_count = (select count(*) from public.vocabulary v where v.chapter_id = c.id and v.is_active),
    passage_count = (select count(*) from public.passages p where p.chapter_id = c.id and p.is_active),
    exercise_count = (select count(*) from public.exercises e where e.chapter_id = c.id and e.is_active)
  where c.id = p_chapter
$$;
create function public.trg_refresh_counts() returns trigger language plpgsql security definer set search_path = public as $$
begin perform public.refresh_chapter_counts(case when tg_op = 'DELETE' then old.chapter_id else new.chapter_id end); return null; end $$;
create trigger vocab_counts after insert or update or delete on public.vocabulary for each row execute function public.trg_refresh_counts();
create trigger passage_counts after insert or update or delete on public.passages for each row execute function public.trg_refresh_counts();
create trigger exercise_counts after insert or update or delete on public.exercises for each row execute function public.trg_refresh_counts();
select public.refresh_chapter_counts(id) from public.chapters;
revoke execute on function public.refresh_chapter_counts(uuid), public.trg_refresh_counts() from public, anon, authenticated;
