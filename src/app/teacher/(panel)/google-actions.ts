"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { decryptSecret } from "@/lib/server/crypto";
import { fetchSheetResult, getAccessTokenForUser, GoogleError, isGoogleConfigured } from "@/lib/server/google";
import { parseSheetId, type ResultData } from "@/lib/results";

async function staffUser() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new GoogleError("Please sign in again.");
  const { data: me } = await supabase.from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
  if (me?.role !== "teacher" && me?.role !== "admin") throw new GoogleError("Only approved teachers can use Google.");
  return { supabase, userId: auth.user.id };
}

function message(err: unknown) {
  if (err instanceof GoogleError) return err.message;
  console.error("[google]", err);
  return "Something went wrong with Google. Please try again.";
}

/** Google se disconnect: token Google pe bhi revoke, aur DB se delete */
export async function disconnectGoogle(): Promise<{ error?: string }> {
  try {
    const { supabase, userId } = await staffUser();
    const { data } = await supabase
      .from("google_connections")
      .select("refresh_token_enc")
      .eq("user_id", userId)
      .maybeSingle();
    if (data?.refresh_token_enc) {
      await fetch("https://oauth2.googleapis.com/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: decryptSecret(data.refresh_token_enc) }),
      }).catch(() => undefined);
    }
    await supabase.from("google_connections").delete().eq("user_id", userId);
    revalidatePath("/teacher");
    return {};
  } catch (err) {
    return { error: message(err) };
  }
}

export type SheetPreview = { sheetId: string; result: ResultData };

/** Sheet ka link → pehle dekh lo (preview), phir notice mein lagao */
export async function previewSheet(link: string, tab: string): Promise<{ preview?: SheetPreview; error?: string }> {
  if (!isGoogleConfigured()) return { error: "Google is not set up on the server yet." };
  const sheetId = parseSheetId(link);
  if (!sheetId) return { error: "Please paste a valid Google Sheets link." };
  try {
    const { supabase, userId } = await staffUser();
    const token = await getAccessTokenForUser(supabase, userId);
    const result = await fetchSheetResult(token, sheetId, tab || null);
    return { preview: { sheetId, result } };
  } catch (err) {
    return { error: message(err) };
  }
}

/** Publish ke baad Sheet badli? → "Refresh from Google" se naya snapshot */
export async function refreshResult(noticeId: string): Promise<{ error?: string }> {
  try {
    const { supabase, userId } = await staffUser();
    const { data: n } = await supabase
      .from("notices")
      .select("result_sheet_id, result_tab")
      .eq("id", noticeId)
      .maybeSingle();
    if (!n?.result_sheet_id) return { error: "This notice has no Google Sheet." };

    const token = await getAccessTokenForUser(supabase, userId);
    const result = await fetchSheetResult(token, n.result_sheet_id, n.result_tab);
    const { data: updated } = await supabase
      .from("notices")
      .update({ result_data: result, result_fetched_at: new Date().toISOString() })
      .eq("id", noticeId)
      .select("id");
    if (!updated?.length) return { error: "You can only refresh your own notices." };
    revalidatePath("/teacher");
    return {};
  } catch (err) {
    return { error: message(err) };
  }
}
