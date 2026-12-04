"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { MEDIA_BUCKET } from "@/lib/media";

export type SettingsState = { error?: string; success?: string };

function text(formData: FormData, key: string, max: number): string | null {
  const v = String(formData.get(key) ?? "").trim();
  return v ? v.slice(0, max) : null;
}

export async function saveSchoolSettings(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please sign in again." };

  const { data: me } = await supabase.from("profiles").select("role, school_id").eq("id", auth.user.id).maybeSingle();
  if (me?.role !== "admin") return { error: "Only admins can change school settings." };
  const schoolId = me.school_id as string | null;
  if (!schoolId) return { error: "Your school is not set up yet. Please run migration 015 in Supabase." };

  const schoolName = text(formData, "school_name", 120);
  if (!schoolName) return { error: "School name is required." };

  const email = text(formData, "email", 200);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Please enter a valid email address." };

  let website = text(formData, "website", 300);
  if (website && !/^https?:\/\//i.test(website)) website = `https://${website}`;

  const { data: current } = await supabase.from("school_settings").select("logo_path").eq("school_id", schoolId).maybeSingle();
  const oldLogo = current?.logo_path ?? null;

  // Logo: ya purana wahi, ya naya (sirf apne folder ka), ya hata diya ("")
  const logoPath = text(formData, "logo_path", 300);
  if (logoPath && logoPath !== oldLogo) {
    const safe = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.[a-z0-9]{1,5}$/i.test(logoPath);
    if (!safe || !logoPath.startsWith(`${auth.user.id}/`)) return { error: "The logo file is invalid. Please upload it again." };
  }
  const logoUrl = logoPath ? supabase.storage.from(MEDIA_BUCKET).getPublicUrl(logoPath).data.publicUrl : null;

  // ---- TV settings + approval (migration 008) ----
  const slide = Math.round(Number(formData.get("slide_seconds") ?? 10));
  const tickerSpeed = String(formData.get("ticker_speed") ?? "normal");
  const sleepOn = Boolean(formData.get("sleep_enabled"));
  const timeOk = (v: string | null) => (v && /^\d{2}:\d{2}$/.test(v) ? v : null);
  const tv = {
    require_approval: Boolean(formData.get("require_approval")),
    slide_seconds: Number.isFinite(slide) ? Math.min(60, Math.max(5, slide)) : 10,
    ticker_speed: ["slow", "normal", "fast"].includes(tickerSpeed) ? tickerSpeed : "normal",
    sleep_start: sleepOn ? timeOk(text(formData, "sleep_start", 5)) : null,
    sleep_end: sleepOn ? timeOk(text(formData, "sleep_end", 5)) : null,
  };
  if (sleepOn && (!tv.sleep_start || !tv.sleep_end)) return { error: "Please set both sleep start and end time." };

  const { data: updated, error } = await supabase
    .from("school_settings")
    .update({
      ...(formData.get("tv_settings_enabled") ? tv : {}),
      school_name: schoolName,
      tagline: text(formData, "tagline", 120),
      logo_path: logoPath,
      logo_url: logoUrl,
      address: text(formData, "address", 300),
      phone: text(formData, "phone", 40),
      email,
      website,
      ticker_message: text(formData, "ticker_message", 300),
      updated_at: new Date().toISOString(),
      updated_by: auth.user.id,
    })
    .eq("school_id", schoolId)
    .select("id");

  if (error) {
    if (/require_approval|slide_seconds|ticker_speed|sleep_/.test(error.message)) {
      return { error: "TV settings and approval need migration 008. Please run it in Supabase." };
    }
    return {
      error: /school_settings/.test(error.message)
        ? "School settings table is missing. Please run migration 005 in Supabase."
        : `Could not save: ${error.message}`,
    };
  }
  if (!updated?.length) return { error: "School settings table is missing. Please run migration 005 in Supabase." };

  // Purana logo badla ya hataya → storage se bhi hatao
  if (oldLogo && oldLogo !== logoPath) await supabase.storage.from(MEDIA_BUCKET).remove([oldLogo]);

  revalidatePath("/teacher", "layout");
  return { success: "School settings saved! The TV display updates automatically." };
}
