"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { useTvSchoolId } from "./tv-school";

type Alert = { id: string; title: string; message: string | null };

// 🚨 Admin ne alert chalu kiya → TV pe sab kuch dhak ke fullscreen laal alert (realtime)
export function EmergencyOverlay() {
  const [alert, setAlert] = useState<Alert | null>(null);
  const schoolId = useTvSchoolId();

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = createClient();
    let cancelled = false;

    async function load() {
      // Sirf isi school ka alert
      let query = supabase.from("emergency_alerts").select("id, title, message").eq("active", true);
      if (schoolId) query = query.eq("school_id", schoolId);
      const { data } = await query
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<Alert>();
      if (!cancelled) setAlert(data ?? null);
    }

    load();
    const channel = supabase
      .channel("emergency-alert")
      .on("postgres_changes", { event: "*", schema: "public", table: "emergency_alerts" }, () => load())
      .subscribe();
    const timer = setInterval(load, 30_000); // realtime miss ho jaye to bhi 30 sec mein

    return () => {
      cancelled = true;
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [schoolId]);

  if (!alert) return null;

  return (
    <div
      role="alert"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-red-700 px-[6vw] text-center text-white"
    >
      <div className="absolute inset-0 animate-pulse bg-gradient-to-b from-red-600 via-red-700 to-red-900" />
      <div className="absolute inset-x-0 top-0 h-[2vh] bg-[repeating-linear-gradient(-45deg,#fde047_0_2vw,#111_2vw_4vw)]" />
      <div className="absolute inset-x-0 bottom-0 h-[2vh] bg-[repeating-linear-gradient(-45deg,#fde047_0_2vw,#111_2vw_4vw)]" />
      <div className="relative">
        <p className="text-[10vw] leading-none">🚨</p>
        <p className="mt-[2vh] text-[2vw] font-black uppercase tracking-[0.4em] text-yellow-300">Emergency Alert</p>
        <h1 className="mt-[3vh] text-[6vw] font-black leading-[1.05] drop-shadow-lg">{alert.title}</h1>
        {alert.message && <p className="mx-auto mt-[4vh] max-w-[80vw] text-[2.6vw] font-semibold">{alert.message}</p>}
      </div>
    </div>
  );
}
