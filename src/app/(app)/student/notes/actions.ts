"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guard";
const S = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");
const uuid = z.string().uuid();
export async function createFolder(f: FormData) {
  const { sb, user } = await requireUser(); const name = S(f.get("name")).trim().slice(0, 60); if (!name) return;
  await sb.from("note_folders").insert({ user_id: user.id, name }); revalidatePath("/student/notes");
}
export async function deleteFolder(f: FormData) { const { sb } = await requireUser(); await sb.from("note_folders").delete().eq("id", uuid.parse(f.get("id"))); revalidatePath("/student/notes"); }
export async function saveNoteEntry(f: FormData) {
  const { sb, user } = await requireUser(); const id = S(f.get("id")); const folder = S(f.get("folder"));
  const row = { title: S(f.get("title")).trim().slice(0, 120), body: S(f.get("body")).slice(0, 10000), folder_id: folder ? uuid.parse(folder) : null, updated_at: new Date().toISOString() };
  if (!row.title && !row.body.trim()) return;
  if (id) await sb.from("user_notes").update(row).eq("id", uuid.parse(id)); else await sb.from("user_notes").insert({ ...row, user_id: user.id });
  revalidatePath("/student/notes"); revalidatePath("/student");
}
export async function deleteNote(f: FormData) { const { sb } = await requireUser(); await sb.from("user_notes").delete().eq("id", uuid.parse(f.get("id"))); revalidatePath("/student/notes"); revalidatePath("/student"); }
