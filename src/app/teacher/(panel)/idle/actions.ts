"use server";

import { revalidatePath } from "next/cache";
import { adminOrError, missingTable } from "@/lib/server/teacher";
import { geocodePlace, NEWS_SOURCES } from "@/lib/server/idle";

export type IdleState = { error?: string; success?: string };

// ⚙️ Idle screen ke switches + news sources
export async function saveIdleSettings(_prev: IdleState, formData: FormData): Promise<IdleState> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };

  const sources = formData.getAll("news_sources").map(String).filter((k) => k in NEWS_SOURCES);
  const { error } = await ctx.supabase
    .from("school_settings")
    .update({
      idle_thought: Boolean(formData.get("idle_thought")),
      idle_fact: Boolean(formData.get("idle_fact")),
      idle_weather: Boolean(formData.get("idle_weather")),
      idle_news: Boolean(formData.get("idle_news")),
      idle_between_notices: Boolean(formData.get("idle_between_notices")),
      builtin_content: Boolean(formData.get("builtin_content")),
      news_sources: sources,
      news_blocklist: String(formData.get("news_blocklist") ?? "").trim().slice(0, 500) || null,
    })
    .eq("school_id", ctx.schoolId);
  if (error) {
    return { error: /idle_|news_|builtin/.test(error.message) ? "This page needs migration 009." : error.message };
  }
  revalidatePath("/teacher/idle");
  return { success: "Saved! The TV updates within a minute." };
}

// 🌤️ Sheher dhoondho (Open-Meteo)
export async function searchPlace(name: string) {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error, results: [] };
  const q = name.trim().slice(0, 80);
  if (q.length < 2) return { error: "Type at least 2 letters.", results: [] };
  const results = await geocodePlace(q);
  return { results, error: results.length ? undefined : "No place found. Try another spelling." };
}

export async function setWeatherPlace(place: string, lat: number, lon: number): Promise<{ error?: string }> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return { error: "Invalid location." };
  }
  const { error } = await ctx.supabase
    .from("school_settings")
    .update({ weather_place: place.slice(0, 120), weather_lat: lat, weather_lon: lon })
    .eq("school_id", ctx.schoolId);
  if (error) return { error: /weather_/.test(error.message) ? "This page needs migration 009." : error.message };
  revalidatePath("/teacher/idle");
  return {};
}

// 💡 Apna thought / fact jodo
export async function addDailyItem(_prev: IdleState, formData: FormData): Promise<IdleState> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };
  const kind = formData.get("kind") === "fact" ? "fact" : "thought";
  const text = String(formData.get("text") ?? "").trim().slice(0, 400);
  const author = String(formData.get("author") ?? "").trim().slice(0, 80) || null;
  const showOnRaw = String(formData.get("show_on") ?? "");
  const show_on = /^\d{4}-\d{2}-\d{2}$/.test(showOnRaw) ? showOnRaw : null;
  if (text.length < 3) return { error: "Please write the text." };

  const { error } = await ctx.supabase.from("daily_content").insert({ kind, text, author: kind === "thought" ? author : null, show_on });
  if (error) return { error: missingTable(error.message, "daily_content") ? "This page needs migration 009." : error.message };
  revalidatePath("/teacher/idle");
  return { success: kind === "thought" ? "Thought added ✓" : "Fact added ✓" };
}

export async function deleteDailyItem(id: string): Promise<{ error?: string }> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };
  const { error } = await ctx.supabase.from("daily_content").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/teacher/idle");
  return {};
}
