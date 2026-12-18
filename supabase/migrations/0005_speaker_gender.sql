-- HanziLab 0005: optional speaker gender on dialogue lines (drives the person icon). JSON field: "gender": "male" | "female".
alter table public.passage_lines add column gender text check (gender in ('male','female'));

create or replace function public._import_lines(p_passage uuid, p_lines jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.passage_lines(passage_id, content_key, speaker, gender, chinese, pinyin, translation_en, translation_bn, audio_path, sort_order)
  select p_passage, e->>'id', e->>'speaker', nullif(e->>'gender',''), e->>'chinese', e->>'pinyin', e->>'translation_en', e->>'translation_bn', e->>'audio_url', (o-1)::int
  from jsonb_array_elements(coalesce(p_lines,'[]')) with ordinality as t(e,o)
  on conflict (passage_id, content_key) do update set speaker = excluded.speaker, gender = excluded.gender, chinese = excluded.chinese, pinyin = excluded.pinyin,
    translation_en = excluded.translation_en, translation_bn = excluded.translation_bn, audio_path = excluded.audio_path, sort_order = excluded.sort_order;
  delete from public.passage_lines where passage_id = p_passage
    and content_key <> all (array(select e->>'id' from jsonb_array_elements(coalesce(p_lines,'[]')) e));
end $$;
