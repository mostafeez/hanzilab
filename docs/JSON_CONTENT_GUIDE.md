# Chapter JSON guide

One file per chapter. Start from `examples/chapter-template.json`.

## Rules
- `schema_version` must be `"1.0"`. Max file size 5 MB.
- Every item has a stable `id` (letters, digits, `-`, `_`). **Never change an id** once students use it: re-importing with the same id updates the row, a new id creates a new row, and an id you remove is deactivated (bookmarks survive).
- Required per vocabulary item: `id`, `word`, `pinyin`, `meaning_en`. Everything else is optional.
- Multiple-choice exercises need 2+ `options`, and `correct_answer` must equal one option exactly.
- Do not paste copyrighted textbook text unless you hold the rights. The template is placeholder content only.
- Extra top-level keys are allowed and kept in the version snapshot.

## Workflow
1. Validate: `parseChapterJson(text)` in `src/lib/validation/chapter.ts` returns field-level errors or a count summary (vocabulary, texts, dialogues, grammar, exercises) for the preview screen.
2. Import as draft: call RPC `import_chapter(payload, false, false)` from a server route (needs `content.write`).
3. Publish: `import_chapter(payload, true, false)` (needs `content.publish`).
4. Updating a published chapter fails unless `p_confirm_overwrite` is true (the admin UI must ask first).
5. Every import stores a snapshot in `chapter_versions` (restore = re-import an old `payload`) and writes an audit-log row. The whole import is one transaction.
6. Export: select the latest `chapter_versions.payload` for the chapter.

## Exam JSON
See `examples/exam-template.json`. Fields: `id`, `title`, `duration_minutes`, `pass_pct`, `access_type`, `questions[]` (`id`, `type`, `prompt`, `options`, `correct_answer`, optional `passage`, `explanation`, `points`). Upload in Control center → Mock exams. Answers stay on the server and are shown to the student only after submitting. Answers submitted more than 30 seconds after the deadline are ignored. `fill_blank` answers must match exactly (case and spacing).

## Extra exercise and section formats
- `sentence_order`: `options` are the word pieces, `correct_answer` is the array of pieces in the right order. Students tap pieces to build the sentence.
- `matching`: add `pairs: [{"left": "...", "right": "..."}]` and `correct_answer: {"left": "right", ...}`.
- `learning_objectives`: array of strings. `warm_up`: `{instructions, questions: [strings]}`. `summary`: `{key_vocabulary, key_grammar, review_questions}`.
- Grammar `examples`: strings or `{chinese, pinyin, translation_en}`. `common_mistakes`: strings or `{wrong, correct, note}`.
- Audio: `audio_url` must be a full `https://` link (for example a public file). Audio plays only when the student taps. Without it, browser speech is used and is not native-speaker audio.
- The order of lesson sections is set per chapter in Control center → Chapters → "Section order and versions". "Restore as draft" re-imports an older saved version as a new draft.

## Speaker icons
Add `"gender": "male"` or `"female"` to a dialogue line to choose its person icon. Without it, the icon is guessed from the speaker's name and falls back to a neutral icon (names like A and B). Run migration 0005 first.

## Several blanks in one exercise
`fill_blank` with several blanks: put the sentences in `options` (one per blank), the word bank in `question` after a colon (`"选词填空：入学、签证、获得"`), and the answers in order in `correct_answer` as an array. Students pick a word for each blank; the whole list is marked together on the server.

## Activities
`activities`: `[{ "id", "type": "role_play" | "writing", "title", "description" }]` appear in an Activities tab before the summary.

## Placeholder lessons
Run `supabase/seed_coming_soon.sql` to show lessons 3-10 as "Coming soon". Importing the real JSON with the same chapter id (for example `hsk4-ch03`) replaces the placeholder.
## Dialogues and texts
Put conversations in `dialogues` (shown as a chat with person icons) and reading passages in `texts`. Do not repeat the same conversation in both, or it appears twice.
