"use server";

import { revalidatePath } from "next/cache";
import { adminOrError, missingTable } from "@/lib/server/teacher";
import { isLayout, normalizeZones } from "@/lib/layouts";

export type ScreenState = { error?: string; success?: string };

function clean(v: FormDataEntryValue | null, max: number) {
  return String(v ?? "").trim().slice(0, max);
}

// ➕ Naya TV register karo (jaise "Main Gate TV")
export async function createScreen(_prev: ScreenState, formData: FormData): Promise<ScreenState> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };
  const name = clean(formData.get("name"), 80);
  if (!name) return { error: "Screen name is required." };

  // 🪟 Layout bhi saath (full ho to bhejo hi mat — taaki migration 010 se pehle bhi TV add ho)
  const layoutRaw = clean(formData.get("layout"), 20);
  const layout = isLayout(layoutRaw) ? layoutRaw : "full";
  const split =
    layout === "full" ? {} : { layout, zones: normalizeZones(layout, clean(formData.get("zones"), 200).split(",")) };

  const { error } = await ctx.supabase
    .from("screens")
    .insert({ name, location: clean(formData.get("location"), 120) || null, ...split });
  if (error) {
    if (/layout|zones/.test(error.message)) return { error: "Split screen needs migration 010. Please run it in Supabase." };
    return { error: missingTable(error.message, "screens") ? "Screens need migration 008." : error.message };
  }
  revalidatePath("/teacher/screens");
  return { success: `“${name}” added. Open its TV link on that TV.` };
}

export async function renameScreen(id: string, name: string, location: string): Promise<{ error?: string }> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };
  const n = name.trim().slice(0, 80);
  if (!n) return { error: "Screen name is required." };
  const { error } = await ctx.supabase.from("screens").update({ name: n, location: location.trim().slice(0, 120) || null }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/teacher/screens");
  return {};
}

// 🖥️ Split screen: layout + har zone mein kya chale
export async function setScreenLayout(id: string, layout: string, zones: string[]): Promise<{ error?: string }> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };
  if (!isLayout(layout)) return { error: "Invalid layout." };
  const clean = normalizeZones(layout, zones);

  const { error } = await ctx.supabase.from("screens").update({ layout, zones: clean }).eq("id", id);
  if (error) {
    return { error: /layout|zones/.test(error.message) ? "Split screen needs migration 010. Please run it in Supabase." : error.message };
  }
  revalidatePath("/teacher/screens");
  return {};
}

// 🪟 Saada /display wale TV ka layout (bina screen link) — save hote hi TV pe (realtime)
export async function saveDefaultLayout(layout: string, zones: string[]): Promise<{ error?: string }> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };
  if (!isLayout(layout)) return { error: "Invalid layout." };

  const { error } = await ctx.supabase
    .from("school_settings")
    .update({ default_layout: layout, default_zones: normalizeZones(layout, zones) })
    .eq("school_id", ctx.schoolId);
  if (error) {
    return {
      error: /default_layout|default_zones/.test(error.message)
        ? "This needs migration 011. Please run it in Supabase."
        : error.message,
    };
  }
  revalidatePath("/teacher/screens");
  return {};
}

export async function deleteScreen(id: string): Promise<{ error?: string }> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };
  const { error } = await ctx.supabase.from("screens").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/teacher/screens");
  return {};
}
