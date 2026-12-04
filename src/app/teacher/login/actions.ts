"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error?: string };
export type SignupState = { error?: string; success?: string; otpSent?: boolean; email?: string };
export type ForgotState = { error?: string; success?: string };

// 🔑 "Forgot password?" — reset link email pe (account ho ya na ho, ek hi jawab: email chhupa rahe)
export async function forgotPassword(_prev: ForgotState, formData: FormData): Promise<ForgotState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Please enter a valid email address." };

  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/teacher/reset-password`,
  });
  if (error && /rate limit|too many/i.test(error.message)) {
    return { error: "Too many requests. Please try again after some time." };
  }
  return { success: "If an account exists for this email, a password reset link has been sent. Check your inbox." };
}

export async function signup(_prev: SignupState, formData: FormData): Promise<SignupState> {
  const fullName = String(formData.get("full_name") ?? "").trim().slice(0, 100);
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (!fullName || !email || !password) return { error: "Full name, email and password are required." };
  if (password.length < 8) return { error: "Password must be at least 8 characters long." };
  if (password !== confirm) return { error: "Passwords do not match." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } },
  });
  if (error) {
    if (["user_already_exists", "email_exists"].includes(error.code ?? "")) return { error: "An account with this email already exists. Please sign in." };
    if (error.code === "weak_password") return { error: "Password is too weak. Use a longer password with letters and numbers." };
    if (["over_email_send_rate_limit", "over_request_rate_limit"].includes(error.code ?? "")) return { error: "Too many attempts. Please try again later." };
    return { error: `Sign up failed: ${error.message}` };
  }

  // Supabase pehle se bane (confirmed) email pe error nahi deta — fake user deta hai jiske identities khali hote hain.
  // Aise email se naya sign-up / login bilkul nahi hona chahiye.
  if (data.user && (data.user.identities?.length ?? 0) === 0) {
    return { error: "An account with this email already exists. Please sign in instead." };
  }

  // Session mila matlab Supabase mein "Confirm email" OFF hai → bina OTP ke login ho jata. Ye allow nahi.
  if (data.session) {
    await supabase.auth.signOut();
    console.error("[signup] Supabase 'Confirm email' is disabled — OTP verification is being skipped.");
    return { error: "Email verification is not enabled on the server. Please contact the school administrator." };
  }

  return { otpSent: true, email, success: `A 6-digit verification code was sent to ${email}. Enter it below to verify your email.` };
}

export async function verifySignupOtp(_prev: SignupState, formData: FormData): Promise<SignupState> {
  const email = String(formData.get("email") ?? "").trim();
  const token = String(formData.get("token") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Please enter a valid email address." };
  if (!/^\d{6}$/.test(token)) return { email, error: "Enter the 6-digit code from your email." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "signup" });
  if (error) {
    if (/expired|invalid/i.test(error.message)) return { email, error: "That code is invalid or expired. Request a new code and try again." };
    return { email, error: `Email verification failed: ${error.message}` };
  }

  // OTP sahi → DB trigger (migration 014) ne role = admin kar diya hoga
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user?.id ?? "")
    .maybeSingle();

  if (profile?.role !== "admin") {
    await supabase.auth.signOut();
    console.error("[verifySignupOtp] role is", profile?.role, "— run supabase/migrations/014_auto_admin_on_email_verify.sql");
    return { email, error: "Email verified, but admin access could not be enabled. Please contact the school administrator." };
  }

  redirect("/teacher/teachers");
}

export async function resendSignupOtp(_prev: SignupState, formData: FormData): Promise<SignupState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Please enter a valid email address." };

  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: "signup", email });
  if (error) {
    if (["over_email_send_rate_limit", "over_request_rate_limit"].includes(error.code ?? "")) {
      return { error: "Too many attempts. Please wait before requesting another code." };
    }
    return { error: `Could not resend the code: ${error.message}` };
  }
  return { email, otpSent: true, success: `A new verification code was sent to ${email}.` };
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) return { error: "Please enter your email and password." };

  const supabase = await createClient();
  const { data: signIn, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    console.error("[login] failed:", error.code, error.message);
    switch (error.code) {
      case "invalid_credentials":
        return { error: "Incorrect email or password." };
      case "email_not_confirmed":
        return { error: "Email not confirmed. Please click the confirmation link in your inbox." };
      case "user_banned":
        return { error: "This account has been disabled." };
      case "over_request_rate_limit":
      case "over_email_send_rate_limit":
        return { error: "Too many attempts. Please try again in 5 minutes." };
      default:
        return { error: `Sign in failed: ${error.message}` };
    }
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", signIn.user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    await supabase.auth.signOut();
    return { error: "This account does not have admin access. Please contact the school administrator." };
  }

  redirect("/teacher/teachers");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/teacher/login");
}
