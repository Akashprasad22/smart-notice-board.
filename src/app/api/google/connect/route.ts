import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { GOOGLE_SCOPES, googleRedirectUri, isGoogleConfigured } from "@/lib/server/google";

// Teacher "Connect Google" dabaye → Google ke login/permission page pe bhejo
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const back = (msg: string) => NextResponse.redirect(`${origin}/teacher?google=${encodeURIComponent(msg)}`);

  if (!isGoogleConfigured()) return back("not_configured");

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.redirect(`${origin}/teacher/login`);
  const { data: me } = await supabase.from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
  if (me?.role !== "teacher" && me?.role !== "admin") return back("not_allowed");

  // CSRF se bachne ke liye random "state" — cookie mein rakho, callback pe match karo
  const state = randomBytes(24).toString("base64url");

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
  url.searchParams.set("redirect_uri", googleRedirectUri(origin));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GOOGLE_SCOPES);
  url.searchParams.set("access_type", "offline"); // refresh token chahiye
  url.searchParams.set("prompt", "consent select_account");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("state", state);

  const res = NextResponse.redirect(url);
  res.cookies.set("g_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
    path: "/api/google",
    maxAge: 600,
  });
  return res;
}
