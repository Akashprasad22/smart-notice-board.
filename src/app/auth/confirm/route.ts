import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Email ke link (sign-up confirm / password reset) pe click → yahan aata hai
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  // Sirf apni app ke /teacher pages pe hi bhejo (bahar ke link pe nahi)
  const nextParam = searchParams.get("next") ?? "";
  const fallback = type === "recovery" ? "/teacher/reset-password" : "/teacher";
  const next = /^\/teacher(\/[\w-]*)*$/.test(nextParam) ? nextParam : fallback;

  const supabase = await createClient();

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }

  return NextResponse.redirect(`${origin}/teacher/login?error=link_expired`);
}
