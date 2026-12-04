"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { categoryThemes } from "@/lib/themes";
import { MEDIA_BUCKET } from "@/lib/media";
import { fetchSheetResult, getAccessTokenForUser, GoogleError } from "@/lib/server/google";
import type { NoticeCategory, NoticePriority } from "@/lib/types";

export type NoticeFormState = { error?: string; success?: string; savedAt?: number };

const PRIORITIES: NoticePriority[] = ["low", "normal", "high"];
const UPLOAD_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.[a-z0-9]{1,5}$/i;

function text(formData: FormData, key: string, max = 2000): string | null {
  const v = String(formData.get(key) ?? "").trim();
  return v ? v.slice(0, max) : null;
}

// Browser ka "2026-12-01T09:00" (teacher ka local time) → sahi UTC ISO time
function localToIso(value: string | null, tzOffsetMinutes: number): string | null {
  if (!value) return null;
  const asUtc = Date.parse(value + ":00Z");
  if (Number.isNaN(asUtc)) return null;
  return new Date(asUtc + tzOffsetMinutes * 60_000).toISOString();
}

type Existing = {
  media_path: string | null;
  result_sheet_id?: string | null;
  result_tab?: string | null;
  pinned?: boolean | null;
} | null;

/**
 * Form ke saare fields padho + check karo. Create aur Edit dono isi ko use karte hain.
 * Edit mein `existing` = purana notice (file/result na badle to waise hi rakho).
 */
async function readNoticeForm(
  formData: FormData,
  supabase: SupabaseClient,
  userId: string,
  existing: Existing,
): Promise<{ error: string } | { fields: Record<string, unknown>; oldMediaToDelete: string | null }> {
  const title = text(formData, "title", 200);
  if (!title) return { error: "Title is required." };

  const category = String(formData.get("category") ?? "general") as NoticeCategory;
  if (!(category in categoryThemes)) return { error: "Invalid category." };

  const priority = String(formData.get("priority") ?? "normal") as NoticePriority;
  if (!PRIORITIES.includes(priority)) return { error: "Invalid priority." };

  const linkUrl = text(formData, "link_url", 1000);
  if (linkUrl && !/^https?:\/\//i.test(linkUrl)) return { error: "Link must start with http:// or https://" };

  const tz = Number(formData.get("tz_offset") ?? 0) || 0;
  const startAt = localToIso(text(formData, "start_at"), tz) ?? new Date().toISOString();
  const endAt = localToIso(text(formData, "end_at"), tz);
  if (endAt && endAt <= startAt) return { error: "End time must be after the start time." };

  const highlights = (text(formData, "highlights") ?? "")
    .split("\n")
    .map((h) => h.trim())
    .filter(Boolean)
    .slice(0, 6);

  const fields: Record<string, unknown> = {
    title,
    subtitle: text(formData, "subtitle", 300),
    body: text(formData, "body", 5000),
    category,
    priority,
    event_date: text(formData, "event_date", 10),
    venue: text(formData, "venue", 200),
    highlights,
    link_url: linkUrl,
    start_at: startAt,
    end_at: endAt,
    status: formData.get("draft") ? "draft" : "live",
  };

  // 🖥️ Kin TVs pe dikhe (khaali = saare). Sirf tab bhejo jab form mein ye option tha (migration 008)
  if (formData.get("screens_enabled")) {
    fields.screen_ids = formData
      .getAll("screen_ids")
      .map(String)
      .filter((v) => /^[0-9a-f-]{36}$/i.test(v))
      .slice(0, 50);
  }

  // 📌 Pin: naya notice → sirf tick ho to bhejo (migration 006 se pehle bhi save ho);
  // edit → column hai to hamesha bhejo (untick = unpin)
  const pinned = Boolean(formData.get("pinned"));
  if (pinned || (existing && "pinned" in existing)) fields.pinned = pinned;

  // ---- Attach file (image/PDF) ----
  let oldMediaToDelete: string | null = null;
  const mediaPath = text(formData, "media_path", 300);
  const mediaKind = text(formData, "media_kind", 10);
  const oldMedia = existing?.media_path ?? null;

  if (mediaPath && mediaPath !== oldMedia) {
    // Nayi file: sirf apne folder ki, aur sahi type
    if (!UPLOAD_PATH.test(mediaPath) || !mediaPath.startsWith(`${userId}/`) || (mediaKind !== "image" && mediaKind !== "pdf")) {
      return { error: "The attached file is invalid. Please upload it again." };
    }
    Object.assign(fields, {
      media_kind: mediaKind,
      media_path: mediaPath,
      media_url: supabase.storage.from(MEDIA_BUCKET).getPublicUrl(mediaPath).data.publicUrl,
      media_name: text(formData, "media_name", 200),
    });
    oldMediaToDelete = oldMedia;
  } else if (!mediaPath && oldMedia) {
    // File hata di
    Object.assign(fields, { media_kind: null, media_path: null, media_url: null, media_name: null });
    oldMediaToDelete = oldMedia;
  }

  // ---- Google Sheet result: server khud teacher ke token se padhta hai ----
  const sheetId = text(formData, "result_sheet_id", 200);
  const tab = text(formData, "result_tab", 200);
  const sameSheet = existing && sheetId === (existing.result_sheet_id ?? null) && tab === (existing.result_tab ?? null);

  if (!sameSheet) {
    if (sheetId) {
      if (!/^[a-zA-Z0-9_-]{20,}$/.test(sheetId)) return { error: "The Google Sheet link is invalid." };
      try {
        const token = await getAccessTokenForUser(supabase, userId);
        const data = await fetchSheetResult(token, sheetId, tab);
        Object.assign(fields, {
          result_data: data,
          result_sheet_id: sheetId,
          result_tab: data.tab,
          result_fetched_at: new Date().toISOString(),
        });
      } catch (err) {
        return { error: err instanceof GoogleError ? err.message : "Could not read the Google Sheet. Please try again." };
      }
    } else if (existing?.result_sheet_id) {
      // Result hata diya
      Object.assign(fields, { result_data: null, result_sheet_id: null, result_tab: null, result_fetched_at: null });
    }
  }

  return { fields, oldMediaToDelete };
}

function dbError(message: string) {
  if (/pinned/.test(message)) return "Pinning is not set up yet. Please run migration 006 in Supabase, or untick 📌 Pin.";
  return "Could not save notice: " + message;
}

// ➕ Naya notice
export async function createNotice(_prev: NoticeFormState, formData: FormData): Promise<NoticeFormState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please sign in again." };

  const read = await readNoticeForm(formData, supabase, auth.user.id, null);
  if ("error" in read) return { error: read.error };

  const { data: saved, error } = await supabase.from("notices").insert(read.fields).select("status").single();
  if (error) return { error: dbError(error.message) };

  revalidatePath("/teacher", "layout");
  const message =
    saved?.status === "pending"
      ? "Notice sent to the admin for approval. It will appear on the TV once approved."
      : saved?.status === "draft"
        ? "Draft saved. It is not on the TV yet."
        : "Notice published! It is now showing on the TV display.";
  return { success: message, savedAt: Date.now() };
}

// ✏️ Pehle se bane notice ko badlo — RLS: teacher apna, admin kisi ka bhi
export async function updateNotice(id: string, _prev: NoticeFormState, formData: FormData): Promise<NoticeFormState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please sign in again." };

  const { data: existing } = await supabase.from("notices").select("*").eq("id", id).maybeSingle<NonNullable<Existing>>();
  if (!existing) return { error: "This notice no longer exists." };

  const read = await readNoticeForm(formData, supabase, auth.user.id, existing);
  if ("error" in read) return { error: read.error };

  const { data: updated, error } = await supabase
    .from("notices")
    .update(read.fields)
    .eq("id", id)
    .select("id, status");
  if (error) return { error: dbError(error.message) };
  if (!updated?.length) return { error: "You can only edit your own notices." };

  // Purani file badli/hati → storage se bhi hatao
  if (read.oldMediaToDelete) await supabase.storage.from(MEDIA_BUCKET).remove([read.oldMediaToDelete]);

  revalidatePath("/teacher", "layout");
  redirect(updated[0].status === "pending" ? "/teacher?updated=pending" : "/teacher?updated=1");
}

export async function deleteNotice(id: string) {
  const supabase = await createClient();

  // Pehle file ka path le lo, phir notice delete, phir storage se file bhi hatao
  const { data: row } = await supabase.from("notices").select("media_path").eq("id", id).maybeSingle();
  const { data: deleted } = await supabase.from("notices").delete().eq("id", id).select("id");

  if (deleted?.length && row?.media_path) {
    await supabase.storage.from(MEDIA_BUCKET).remove([row.media_path]);
  }
  revalidatePath("/teacher", "layout");
}

export async function setNoticeStatus(id: string, status: "live" | "draft") {
  const supabase = await createClient();
  await supabase.from("notices").update({ status }).eq("id", id);
  revalidatePath("/teacher", "layout");
}

// 📌 Pin / Unpin — RLS: teacher apna, admin kisi ka bhi
export async function setNoticePinned(id: string, pinned: boolean): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("notices").update({ pinned }).eq("id", id).select("id");
  if (error) {
    return {
      error: /pinned/.test(error.message) ? "Pinning is not set up yet. Please run migration 006 in Supabase." : error.message,
    };
  }
  if (!data?.length) return { error: "You can only pin your own notices." };
  revalidatePath("/teacher", "layout");
  return {};
}
