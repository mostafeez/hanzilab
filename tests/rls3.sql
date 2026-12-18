\set ON_ERROR_STOP on
do $$ begin
  if (select word_count from public.chapters where content_key='hsk4-ch01') <> 1 or (select passage_count from public.chapters where content_key='hsk4-ch01') <> 2 or (select exercise_count from public.chapters where content_key='hsk4-ch01') <> 1 then raise exception 'FAIL chapter counts after import'; end if;
  raise notice 'PASS chapter counts follow imports';
  update public.vocabulary set is_active=false where chapter_id=(select id from public.chapters where content_key='hsk4-ch01');
  if (select word_count from public.chapters where content_key='hsk4-ch01') <> 0 then raise exception 'FAIL counts after deactivation'; end if;
  raise notice 'PASS counts update when content is deactivated';
end $$;
