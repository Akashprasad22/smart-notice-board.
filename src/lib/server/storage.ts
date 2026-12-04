// SIRF server pe — storage ki files ki list (admin Storage page aur cleanup ke liye)
import type { SupabaseClient } from "@supabase/supabase-js";
import { MEDIA_BUCKET } from "@/lib/media";

export type StorageFile = { path: string; size: number; created: string | null };

/** Bucket ki saari files (har teacher ka folder) — admin ke liye (migration 008 ki policy chahiye) */
export async function listAllFiles(supabase: SupabaseClient): Promise<StorageFile[] | null> {
  const bucket = supabase.storage.from(MEDIA_BUCKET);
  const { data: folders, error } = await bucket.list("", { limit: 1000 });
  if (error) return null;

  const files: StorageFile[] = [];
  for (const f of folders ?? []) {
    if (f.id) {
      files.push({ path: f.name, size: Number(f.metadata?.size ?? 0), created: f.created_at ?? null });
      continue;
    }
    const { data: inner } = await bucket.list(f.name, { limit: 1000 });
    for (const x of inner ?? []) {
      if (!x.id) continue;
      files.push({ path: `${f.name}/${x.name}`, size: Number(x.metadata?.size ?? 0), created: x.created_at ?? null });
    }
  }
  return files;
}

/** Kaun si files kisi notice ya logo mein use ho rahi hain */
export async function usedPaths(supabase: SupabaseClient): Promise<Set<string>> {
  const [{ data: notices }, { data: school }] = await Promise.all([
    supabase.from("notices").select("media_path").not("media_path", "is", null),
    // RLS: login wale admin ko sirf apne school ki row milti hai
    supabase.from("school_settings").select("logo_path").limit(1).maybeSingle(),
  ]);
  const used = new Set<string>((notices ?? []).map((n) => n.media_path as string));
  if (school?.logo_path) used.add(school.logo_path);
  return used;
}

/** Ek din se purani, kahin use na hui files */
export function findUnused(files: StorageFile[], used: Set<string>, now: number) {
  const dayAgo = now - 86_400_000; // abhi-abhi upload hui (form bhar rahe) files ko mat chhuo
  return files.filter((f) => !used.has(f.path) && (!f.created || Date.parse(f.created) < dayAgo));
}
