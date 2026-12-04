"use server";

import { revalidatePath } from "next/cache";
import { adminOrError, missingTable } from "@/lib/server/teacher";

export type AlertState = { error?: string; success?: string };

// 🚨 Saare TVs pe turant fullscreen alert
export async function startAlert(_prev: AlertState, formData: FormData): Promise<AlertState> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };

  const title = String(formData.get("title") ?? "").trim().slice(0, 120);
  const message = String(formData.get("message") ?? "").trim().slice(0, 500) || null;
  if (!title) return { error: "Alert title is required." };

  // Pehle wala chalu alert band (ek samay pe ek hi)
  await ctx.supabase.from("emergency_alerts").update({ active: false, ended_at: new Date().toISOString() }).eq("active", true);

  const { error } = await ctx.supabase.from("emergency_alerts").insert({ title, message, active: true });
  if (error) {
    return {
      error: missingTable(error.message, "emergency_alerts")
        ? "Emergency alerts need migration 008. Please run it in Supabase."
        : `Could not start alert: ${error.message}`,
    };
  }
  revalidatePath("/teacher/alert");
  return { success: "🚨 Alert is now showing on all TV screens." };
}

export async function endAlert(id: string): Promise<{ error?: string }> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };
  const { error } = await ctx.supabase
    .from("emergency_alerts")
    .update({ active: false, ended_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/teacher/alert");
  return {};
}
