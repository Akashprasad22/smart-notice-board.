import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { encryptSecret } from "@/lib/server/crypto";
import { googleRedirectUri, isGoogleConfigured } from "@/lib/server/google";

function sameState(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// Google permission dene ke baad yahan aata hai → token encrypt karke save
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const params = request.nextUrl.searchParams;
  const back = (msg: string) => {
    const res = NextResponse.redirect(`${origin}/teacher?google=${encodeURIComponent(msg)}`);
    res.cookies.delete({ name: "g_oauth_state", path: "/api/google" });
    return res;
  };

  if (!isGoogleConfigured()) return back("not_configured");
  if (params.get("error")) return back("cancelled");

  const code = params.get("code");
  const state = params.get("state") ?? "";
  const expected = request.cookies.get("g_oauth_state")?.value ?? "";
  if (!code || !expected || !sameState(state, expected)) return back("invalid_state");

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.redirect(`${origin}/teacher/login`);

  // Code → tokens
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: googleRedirectUri(origin),
      grant_type: "authorization_code",
    }),
  });
  const tokens = (await tokenRes.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    scope?: string;
  };
  if (!tokenRes.ok || !tokens.access_token) return back("token_failed");
  if (!tokens.scope?.includes("spreadsheets.readonly")) return back("no_sheets_permission");
  if (!tokens.refresh_token) return back("no_refresh_token");

  // Kis Google account se connect hua (sirf dikhane ke liye)
  const info = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  })
    .then((r) => r.json() as Promise<{ email?: string }>)
    .catch(() => ({ email: undefined }));

  const { error } = await supabase.from("google_connections").upsert({
    user_id: auth.user.id,
    google_email: info.email ?? null,
    refresh_token_enc: encryptSecret(tokens.refresh_token),
    scope: tokens.scope,
    connected_at: new Date().toISOString(),
  });
  if (error) return back(/google_connections/.test(error.message) ? "missing_migration" : "save_failed");

  return back("connected");
}
