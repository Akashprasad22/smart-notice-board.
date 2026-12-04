"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { useTvSchoolId } from "./tv-school";

/** 🖥️ Is TV ka "main online hoon" signal — Admin Panel → Screens mein 🟢 dikhta hai */
export function useScreenHeartbeat(screenId: string | null) {
  useEffect(() => {
    if (!isSupabaseConfigured || !screenId) return;
    const supabase = createClient();
    const beat = () => void supabase.rpc("screen_heartbeat", { p_screen: screenId });
    beat();
    const id = setInterval(beat, 60_000);
    return () => clearInterval(id);
  }, [screenId]);
}

export type CalendarItem = { id: string; title: string; start_date: string; end_date: string | null; kind: string };

/** 📅 School calendar ke aane wale din (chhutti, exam, event) — TV ticker aur khaali screen pe */
export function useUpcomingCalendar(limit = 5): CalendarItem[] {
  const [items, setItems] = useState<CalendarItem[]>([]);
  const schoolId = useTvSchoolId();

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = createClient();
    let cancelled = false;

    async function load() {
      const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD (TV ka local)
      let query = supabase
        .from("calendar_events")
        .select("id, title, start_date, end_date, kind")
        .or(`start_date.gte.${today},end_date.gte.${today}`);
      if (schoolId) query = query.eq("school_id", schoolId);
      const { data } = await query.order("start_date").limit(limit);
      if (!cancelled && data) setItems(data as CalendarItem[]);
    }

    load();
    const channel = supabase
      .channel("calendar-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "calendar_events" }, () => load())
      .subscribe();
    const timer = setInterval(load, 30 * 60_000); // din badalne pe list aage badhe

    return () => {
      cancelled = true;
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [limit, schoolId]);

  return items;
}

const KIND_ICON: Record<string, string> = { holiday: "🏖️", exam: "📝", event: "🎉", other: "📅" };

/** "🏖️ Diwali Holiday — Mon, 1 Nov (in 5 days)" */
export function calendarLabel(c: CalendarItem, now: Date | null) {
  const [y, m, d] = c.start_date.split("-").map(Number);
  const start = new Date(y, m - 1, d);
  const date = start.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  let when = "";
  if (now) {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const days = Math.round((start.getTime() - today.getTime()) / 86_400_000);
    when = days <= 0 ? " (today)" : days === 1 ? " (tomorrow)" : ` (in ${days} days)`;
  }
  return `${KIND_ICON[c.kind] ?? "📅"} ${c.title} — ${date}${when}`;
}
