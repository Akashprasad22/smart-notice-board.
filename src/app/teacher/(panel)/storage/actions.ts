"use server";

import { revalidatePath } from "next/cache";
import { adminOrError } from "@/lib/server/teacher";
import { findUnused, listAllFiles, usedPaths } from "@/lib/server/storage";
import { MEDIA_BUCKET } from "@/lib/media";

// 🧹 X din pehle expire hue notices (aur unki files) delete
export async function deleteExpiredNotices(days: number): Promise<{ error?: string; success?: string }> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };
  const d = Math.max(0, Math.min(3650, Math.round(Number(days) || 0)));
  const before = new Date(Date.now() - d * 86_400_000).toISOString();

  const { data: old, error } = await ctx.supabase
    .from("notices")
    .select("id, media_path")
    .not("end_at", "is", null)
    .lt("end_at", before);
  if (error) return { error: error.message };
  if (!old?.length) return { success: "Nothing to clean — no notices expired that long ago." };

  const { error: delErr } = await ctx.supabase.from("notices").delete().in("id", old.map((n) => n.id));
  if (delErr) return { error: delErr.message };

  const files = old.map((n) => n.media_path).filter(Boolean) as string[];
  if (files.length) await ctx.supabase.storage.from(MEDIA_BUCKET).remove(files);

  revalidatePath("/teacher", "layout");
  return { success: `Deleted ${old.length} expired notice(s) and ${files.length} file(s).` };
}

// 🗑️ Upload hui par kisi notice/logo mein nahi lagi files (1 din se purani) delete
export async function deleteUnusedFiles(): Promise<{ error?: string; success?: string }> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };

  const [files, used] = await Promise.all([listAllFiles(ctx.supabase), usedPaths(ctx.supabase)]);
  if (!files) return { error: "Could not read storage. Please run migration 008." };

  const unused = findUnused(files, used, Date.now());
  if (!unused.length) return { success: "No unused files found." };

  const paths = unused.map((f) => f.path);
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await ctx.supabase.storage.from(MEDIA_BUCKET).remove(paths.slice(i, i + 100));
    if (error) return { error: error.message };
  }
  revalidatePath("/teacher/storage");
  return { success: `Deleted ${unused.length} unused file(s).` };
}
