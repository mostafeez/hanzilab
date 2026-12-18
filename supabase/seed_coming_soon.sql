-- Optional seed: lessons 3-10 of "New HSK Course 4A" as "Coming soon" cards (titles from the book's contents page).
-- Run once after importing Lesson 1 (or any time). A lesson with no words, texts or exercises shows as "Coming soon";
-- importing its real JSON later (same chapter id, e.g. hsk4-ch03) replaces the placeholder automatically.
insert into public.courses(code, title, language, level) values ('HSK-3.0-L4', 'HSK 3.0 Level 4', 'Chinese', 4) on conflict (code) do nothing;
insert into public.chapters(content_key, course_id, number, title_zh, title_en, status, access_type)
select v.key, (select id from public.courses where code = 'HSK-3.0-L4'), v.num, v.zh, v.en, 'published', 'premium'
from (values
  ('hsk4-ch03', 3, '手机扫一下', 'Just scan with your phone'),
  ('hsk4-ch04', 4, '很高兴能帮到你', 'I''m glad I could help you'),
  ('hsk4-ch05', 5, '“不怕辣”和“怕不辣”', '“Not afraid of spicy” vs. “Afraid of not spicy”'),
  ('hsk4-ch06', 6, '我陪你去看病', 'I will go with you to see the doctor'),
  ('hsk4-ch07', 7, '在工作中学习', 'Learning on the job'),
  ('hsk4-ch08', 8, '该放松时就放松', 'Relax when it''s time to relax'),
  ('hsk4-ch09', 9, '遇见你，刚刚好', 'Meeting you, just perfect'),
  ('hsk4-ch10', 10, '南方不懂北方的冷', 'Southerners just don''t get the Northern cold')
) as v(key, num, zh, en)
on conflict (content_key) do nothing;
