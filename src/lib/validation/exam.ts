import { z } from "zod";
const id = z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/, "IDs may only use letters, digits, '-' and '_'");
const question = z.object({
  id, type: z.enum(["multiple_choice", "true_false", "fill_blank", "listening", "reading", "sentence_order"]),
  prompt: z.string().min(1).max(2000), options: z.array(z.string().max(500)).default([]), passage: z.string().max(10000).nullable().optional(),
  audio_url: z.string().max(500).nullable().optional(), correct_answer: z.any(), explanation: z.string().max(2000).optional(), points: z.number().int().positive().max(100).optional(),
}).passthrough().superRefine((q, ctx) => {
  if (q.correct_answer === undefined || q.correct_answer === null || q.correct_answer === "") ctx.addIssue({ code: "custom", path: ["correct_answer"], message: "correct_answer is required" });
  if (["multiple_choice", "listening", "reading"].includes(q.type) && q.options.length >= 2 && !q.options.includes(q.correct_answer)) ctx.addIssue({ code: "custom", path: ["correct_answer"], message: "must match one option exactly" });
});
export const examSchema = z.object({
  id, title: z.string().min(1).max(200), description: z.string().max(2000).optional(), duration_minutes: z.number().int().min(1).max(600),
  pass_pct: z.number().int().min(0).max(100).default(60), access_type: z.enum(["free", "premium"]).default("premium"), questions: z.array(question).min(1).max(300),
}).passthrough().superRefine((e, ctx) => { const s = new Set<string>(); e.questions.forEach((q, i) => { if (s.has(q.id)) ctx.addIssue({ code: "custom", path: ["questions", i, "id"], message: `Duplicate id "${q.id}"` }); s.add(q.id); }); });
export function parseExamJson(raw: string) {
  if (raw.length > 2_000_000) return { ok: false as const, errors: [{ path: "", message: "File too large" }] };
  let j: unknown; try { j = JSON.parse(raw); } catch (e) { return { ok: false as const, errors: [{ path: "", message: `Invalid JSON: ${(e as Error).message}` }] }; }
  const r = examSchema.safeParse(j);
  return r.success ? { ok: true as const, data: r.data } : { ok: false as const, errors: r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) };
}
