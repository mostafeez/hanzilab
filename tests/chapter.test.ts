import { readFileSync } from "node:fs";
import { parseChapterJson } from "../src/lib/validation/chapter";
const raw = readFileSync(new URL("../examples/chapter-template.json", import.meta.url), "utf8");
const fail: string[] = [];
const check = (name: string, cond: boolean) => { console.log((cond ? "PASS " : "FAIL ") + name); if (!cond) fail.push(name); };

const ok = parseChapterJson(raw);
check("example template validates", ok.ok && ok.summary.vocabulary === 1 && ok.summary.dialogues === 1 && ok.summary.exercises === 3);

const mut = (f: (j: any) => void) => { const j = JSON.parse(raw); f(j); return parseChapterJson(JSON.stringify(j)); };
check("rejects broken JSON", !parseChapterJson("{nope").ok);
check("rejects duplicate vocab id", !mut((j) => j.vocabulary.push({ ...j.vocabulary[0] })).ok);
check("rejects answer not in options", !mut((j) => (j.exercises[0].correct_answer = "zzz")).ok);
check("rejects bad id characters", !mut((j) => (j.vocabulary[0].id = "bad id!")).ok);
check("rejects wrong schema_version", !mut((j) => (j.schema_version = "2.0")).ok);
check("rejects missing pinyin", !mut((j) => delete j.vocabulary[0].pinyin).ok);
check("accepts extra optional sections", mut((j) => (j.custom_section = { a: 1 })).ok);
const big = parseChapterJson(" ".repeat(6 * 1024 * 1024));
check("rejects oversized file", !big.ok);
const bad = mut((j) => (j.exercises[0].correct_answer = "zzz"));
if (!bad.ok) console.log("  sample error:", JSON.stringify(bad.errors[0]));
process.exit(fail.length ? 1 : 0);
