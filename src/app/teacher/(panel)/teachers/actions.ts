"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { adminOrError } from "@/lib/server/teacher";

export type Role = "pending" | "teacher" | "admin" | "blocked";
const ROLES: Role[] = ["pending", "teacher", "admin", "blocked"];

export async function setRole(userId: string, role: Role): Promise<{ error?: string }> {
  if (!ROLES.includes(role)) return { error: "Invalid role." };
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };

  // Admin khud ko galti se hata/block na kar de (warna koi admin nahi bachega)
  if (ctx.userId === userId && role !== "admin") return { error: "You cannot remove your own admin role." };

  const { data, error } = await ctx.supabase.from("profiles").update({ role }).eq("id", userId).select("id");
  if (error) {
    return {
      error: /profiles_role_check/.test(error.message)
        ? "Blocking needs migration 008. Please run it in Supabase."
        : error.message,
    };
  }
  if (!data?.length) return { error: "Permission denied. Only admins can change roles." };

  revalidatePath("/teacher/teachers");
  return {};
}

// ✏️ Teacher ka naam / department
export async function updateTeacher(userId: string, fullName: string, department: string): Promise<{ error?: string }> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };

  const name = fullName.trim().slice(0, 100);
  if (!name) return { error: "Name is required." };
  const dept = department.trim().slice(0, 80) || null;

  const { data, error } = await ctx.supabase
    .from("profiles")
    .update({ full_name: name, department: dept })
    .eq("id", userId)
    .select("id");
  if (error) {
    return { error: /department/.test(error.message) ? "Department needs migration 008." : error.message };
  }
  if (!data?.length) return { error: "Permission denied." };
  revalidatePath("/teacher/teachers");
  return {};
}

// 🔑 Teacher ko "password reset" email bhejo
export async function sendPasswordReset(email: string): Promise<{ error?: string; success?: string }> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };
  if (!email) return { error: "This teacher has no email address." };

  const origin = (await headers()).get("origin") ?? "";
  const { error } = await ctx.supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/teacher/reset-password`,
  });
  if (error) {
    return {
      error: /rate limit|too many/i.test(error.message)
        ? "Email limit reached. Supabase's free email allows only a few emails per hour — try again later."
        : `Could not send email: ${error.message}`,
    };
  }
  return { success: `Password reset link sent to ${email}.` };
}
