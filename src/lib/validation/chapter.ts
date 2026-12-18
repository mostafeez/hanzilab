import { z } from "zod";

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024; // 5 MB per chapter file

const id = z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/, "IDs may only use letters, digits, '-' and '_'");
const text = z.string().max(5000);
const optText = z.string().max(5000).nullable().optional();
const audio = z.string().max(500).nullable().optional();

const example = z.object({
  chinese: z.string().min(1).max(500),
  pinyin: z.string().max(500).optional().default(""),
  translation_en: z.string().max(1000).optional().default(""),
  translation_bn: optText,
}).passthrough();

const vocabulary = z.object({
  id, word: z.string().min(1).max(40), pinyin: z.string().min(1).max(100),
  meaning_en: z.string().min(1).max(500), meaning_bn: optText,
  part_of_speech: z.string().max(40).nullable().optional(),
  audio_url: audio, examples: z.array(example).default([]),
  tags: z.array(z.string().max(40)).default([]),
  difficulty: z.number().int().min(1).max(5).nullable().optional(), notes: optText,
}).passthrough();

const line = z.object({
  id, speaker: z.string().max(40).nullable().optional(), gender: z.enum(["male", "female"]).nullable().optional(),
  chinese: z.string().min(1).max(1000), pinyin: optText,
  translation_en: optText, translation_bn: optText, audio_url: audio,
}).passthrough();

const reading = z.object({ id, title: z.string().max(200), type: z.string().max(40).optional(), audio_url: audio, content: z.array(line).min(1) }).passthrough();
const dialogue = z.object({ id, title: z.string().max(200), audio_url: audio, lines: z.array(line).min(1) }).passthrough();

const languagePoint = z.object({
  id, title: z.string().min(1).max(200), structure: text.optional().default(""),
  explanation_en: text.optional().default(""), explanation_bn: optText,
  examples: z.array(z.any()).default([]), common_mistakes: z.array(z.any()).default([]),
}).passthrough();

const exercise = z.object({
  id, type: z.enum(["multiple_choice", "true_false", "fill_blank", "sentence_order", "matching"]),
  question: z.string().min(1).max(2000), options: z.array(z.string().max(500)).default([]),
  correct_answer: z.any(), explanation: z.string().max(2000).optional().default(""),
  points: z.number().int().positive().max(100).optional(),
}).passthrough().superRefine((e, ctx) => {
  if (e.correct_answer === undefined || e.correct_answer === null || e.correct_answer === "")
    ctx.addIssue({ code: "custom", path: ["correct_answer"], message: "correct_answer is required" });
  if (e.type === "sentence_order" && !Array.isArray(e.correct_answer)) ctx.addIssue({ code: "custom", path: ["correct_answer"], message: "sentence_order needs correct_answer as an array of pieces in order" });
  if (e.type === "matching") {
    const pairs = (e as any).pairs;
    if (!Array.isArray(pairs) || pairs.length < 2 || pairs.some((x: any) => typeof x?.left !== "string" || typeof x?.right !== "string")) ctx.addIssue({ code: "custom", path: ["pairs"], message: "matching needs pairs: [{left, right}, ...] (2 or more)" });
    if (typeof e.correct_answer !== "object" || Array.isArray(e.correct_answer)) ctx.addIssue({ code: "custom", path: ["correct_answer"], message: "matching needs correct_answer as an object {left: right}" });
  }
  if (e.type === "multiple_choice") {
    if (e.options.length < 2) ctx.addIssue({ code: "custom", path: ["options"], message: "multiple_choice needs at least 2 options" });
    else if (!e.options.includes(e.correct_answer)) ctx.addIssue({ code: "custom", path: ["correct_answer"], message: "correct_answer must match one of the options exactly" });
  }
});

export const chapterSchema = z.object({
  schema_version: z.literal("1.0"),
  course: z.object({ code: z.string().min(1).max(40), title: z.string().min(1).max(200), language: z.string().default("Chinese"), level: z.number().int().min(1).max(9).optional() }),
  chapter: z.object({
    id, number: z.number().int().positive(), title_zh: z.string().min(1).max(200), title_en: z.string().min(1).max(300),
    description: z.string().max(2000).optional().default(""), status: z.enum(["draft", "published"]).default("draft"),
    access_type: z.enum(["free", "premium"]).default("premium"), estimated_minutes: z.number().int().positive().max(1000).optional(),
  }),
  learning_objectives: z.array(z.any()).default([]),
  warm_up: z.object({ instructions: z.string().default(""), questions: z.array(z.any()).default([]) }).passthrough().default({}),
  vocabulary: z.array(vocabulary).default([]),
  texts: z.array(reading).default([]),
  dialogues: z.array(dialogue).default([]),
  language_points: z.array(languagePoint).default([]),
  exercises: z.array(exercise).default([]),
  activities: z.array(z.any()).default([]),
  resources: z.array(z.any()).default([]),
  summary: z.object({ key_vocabulary: z.array(z.any()).default([]), key_grammar: z.array(z.any()).default([]), review_questions: z.array(z.any()).default([]) }).passthrough().default({}),
}).passthrough().superRefine((c, ctx) => {
  const dupes = (items: { id: string }[], path: string) => {
    const seen = new Set<string>();
    items.forEach((x, i) => { if (seen.has(x.id)) ctx.addIssue({ code: "custom", path: [path, i, "id"], message: `Duplicate id "${x.id}"` }); seen.add(x.id); });
  };
  dupes(c.vocabulary, "vocabulary"); dupes(c.language_points, "language_points"); dupes(c.exercises, "exercises");
  dupes([...c.texts, ...c.dialogues], "texts");
  [...c.texts.map((t) => t.content), ...c.dialogues.map((d) => d.lines)].forEach((ls, k) => dupes(ls, `passage_lines_${k}`));
});

export type ChapterJson = z.infer<typeof chapterSchema>;

export type ParseResult =
  | { ok: true; data: ChapterJson; summary: ChapterSummary }
  | { ok: false; errors: { path: string; message: string }[] };

export interface ChapterSummary { vocabulary: number; texts: number; dialogues: number; grammar: number; exercises: number; resources: number }

export function summarizeChapter(c: ChapterJson): ChapterSummary {
  return { vocabulary: c.vocabulary.length, texts: c.texts.length, dialogues: c.dialogues.length, grammar: c.language_points.length, exercises: c.exercises.length, resources: c.resources.length };
}

/** Validate raw file text. Use on the server before calling the import_chapter RPC. */
export function parseChapterJson(raw: string): ParseResult {
  if (new TextEncoder().encode(raw).length > MAX_IMPORT_BYTES)
    return { ok: false, errors: [{ path: "", message: `File is larger than ${MAX_IMPORT_BYTES / 1024 / 1024} MB` }] };
  let json: unknown;
  try { json = JSON.parse(raw); } catch (e) { return { ok: false, errors: [{ path: "", message: `Invalid JSON: ${(e as Error).message}` }] }; }
  const r = chapterSchema.safeParse(json);
  if (!r.success) return { ok: false, errors: r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) };
  return { ok: true, data: r.data, summary: summarizeChapter(r.data) };
}
