"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { DEFAULT_SCHOOL, SCHOOL_COLUMNS, type SchoolSettings } from "@/lib/school";
import { useTvSchoolId } from "./tv-school";

// School ka naam/logo/details/layout — Admin Panel mein save karte hi TV pe turant badle
// loaded = database se aa gaya (tab tak default dikhta hai)
export function useSchoolState(): { school: SchoolSettings; loaded: boolean } {
  const [school, setSchool] = useState<SchoolSettings>(DEFAULT_SCHOOL);
  const [loaded, setLoaded] = useState(!isSupabaseConfigured);
  const schoolId = useTvSchoolId();

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = createClient();
    let cancelled = false;

    async function load() {
      // Is TV ke school ki settings (school na pata ho to pehla school)
      const query = supabase.from("school_settings").select(SCHOOL_COLUMNS);
      const { data } = await (schoolId ? query.eq("school_id", schoolId) : query.order("id").limit(1)).maybeSingle<SchoolSettings>();
      if (cancelled) return;
      if (data) setSchool({ ...DEFAULT_SCHOOL, ...data });
      setLoaded(true);
    }

    load();
    // Har hook ka apna channel naam — ek page pe ye hook do baar chale tab bhi takraaye nahi
    const channel = supabase
      .channel(`school-settings-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "school_settings" }, () => load())
      .subscribe();
    const timer = setInterval(load, 60_000); // realtime chhoot jaye to bhi 1 minute mein

    return () => {
      cancelled = true;
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [schoolId]);

  return { school, loaded };
}

export function useSchoolSettings(): SchoolSettings {
  return useSchoolState().school;
}
