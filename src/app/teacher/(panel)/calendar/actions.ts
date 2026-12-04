"use server";

import { revalidatePath } from "next/cache";
import { adminOrError, missingTable } from "@/lib/server/teacher";

export type CalendarState = { error?: string; success?: string; savedAt?: number };

const KINDS = ["holiday", "exam", "event", "other"];
const YMD = /^\d{4}-\d{2}-\d{2}$/;

// ➕ Chhutti / exam / event calendar mein jodo
export async function addCalendarItem(_prev: CalendarState, formData: FormData): Promise<CalendarState> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };

  const title = String(formData.get("title") ?? "").trim().slice(0, 120);
  const start = String(formData.get("start_date") ?? "");
  const endRaw = String(formData.get("end_date") ?? "");
  const kind = String(formData.get("kind") ?? "holiday");
  if (!title) return { error: "Title is required." };
  if (!YMD.test(start)) return { error: "Please choose a start date." };
  const end = YMD.test(endRaw) ? endRaw : null;
  if (end && end < start) return { error: "End date must be on or after the start date." };
  if (!KINDS.includes(kind)) return { error: "Invalid type." };

  const { error } = await ctx.supabase
    .from("calendar_events")
    .insert({ title, start_date: start, end_date: end && end !== start ? end : null, kind });
  if (error) {
    return { error: missingTable(error.message, "calendar_events") ? "Calendar needs migration 008." : error.message };
  }
  revalidatePath("/teacher/calendar");
  return { success: `“${title}” added. It will show on the TV as the day comes closer.`, savedAt: Date.now() };
}

export async function deleteCalendarItem(id: string): Promise<{ error?: string }> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };
  const { error } = await ctx.supabase.from("calendar_events").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/teacher/calendar");
  return {};
}
