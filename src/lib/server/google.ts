// SIRF server pe — Google OAuth + Sheets API (token kabhi browser/TV tak nahi jaata)
import type { SupabaseClient } from "@supabase/supabase-js";
import { cleanSheetValues, type ResultData } from "@/lib/results";
import { decryptSecret } from "./crypto";

// Sirf Sheets padhne ki permission (likhne/delete ki nahi) + teacher ka email
export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/spreadsheets.readonly",
].join(" ");

export function isGoogleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_TOKEN_KEY);
}

export function googleRedirectUri(origin: string) {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || origin).replace(/\/$/, "");
  return `${base}/api/google/callback`;
}

export class GoogleError extends Error {}

/** Teacher Panel ke liye: Google set up hai? Ye teacher connected hai? (sirf email, token nahi) */
export async function loadGoogleStatus(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from("google_connections").select("google_email").eq("user_id", userId).maybeSingle();
  return { configured: isGoogleConfigured(), connected: Boolean(data), email: (data?.google_email as string) ?? null };
}

/** Teacher ke saved (encrypted) refresh token se naya access token */
export async function getAccessTokenForUser(supabase: SupabaseClient, userId: string): Promise<string> {
  const { data, error } = await supabase
    .from("google_connections")
    .select("refresh_token_enc")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new GoogleError("Google connection table is missing. Please run migration 007.");
  if (!data) throw new GoogleError("Your Google account is not connected. Click “Connect Google” first.");

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: decryptSecret(data.refresh_token_enc),
      grant_type: "refresh_token",
    }),
  });
  const json = (await res.json().catch(() => ({}))) as { access_token?: string; error?: string };
  if (!res.ok || !json.access_token) {
    if (json.error === "invalid_grant") {
      throw new GoogleError("Google access was removed or expired. Please disconnect and connect Google again.");
    }
    throw new GoogleError("Could not talk to Google. Please try again.");
  }
  return json.access_token;
}

/** Spreadsheet ki ek tab (khaali = pehli tab) padho → saaf result */
export async function fetchSheetResult(accessToken: string, sheetId: string, tab?: string | null): Promise<ResultData> {
  const auth = { Authorization: `Bearer ${accessToken}` };

  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}?fields=properties.title,sheets.properties.title`,
    { headers: auth },
  );
  if (metaRes.status === 404) throw new GoogleError("Sheet not found. Please check the link.");
  if (metaRes.status === 403) {
    throw new GoogleError("Your Google account cannot open this sheet. Use a sheet you own or that is shared with you.");
  }
  if (!metaRes.ok) throw new GoogleError("Could not open the sheet. Please try again.");
  const meta = (await metaRes.json()) as {
    properties?: { title?: string };
    sheets?: { properties?: { title?: string } }[];
  };

  const tabs = (meta.sheets ?? []).map((s) => s.properties?.title ?? "").filter(Boolean);
  const wanted = tab?.trim();
  const tabName = wanted ? tabs.find((t) => t.toLowerCase() === wanted.toLowerCase()) : tabs[0];
  if (!tabName) throw new GoogleError(`Tab “${wanted}” not found. Tabs in this sheet: ${tabs.join(", ")}`);

  const range = `'${tabName.replace(/'/g, "''")}'!A1:T501`;
  const valRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(range)}?majorDimension=ROWS`,
    { headers: auth },
  );
  if (!valRes.ok) throw new GoogleError("Could not read the sheet values. Please try again.");
  const vals = (await valRes.json()) as { values?: unknown[][] };

  const result = cleanSheetValues(vals.values ?? [], meta.properties?.title ?? "Result", tabName);
  if (!result || result.rows.length === 0) throw new GoogleError("This sheet tab is empty. Put headers in row 1 and data below.");
  return result;
}
