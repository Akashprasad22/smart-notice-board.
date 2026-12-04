"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

// 🏫 Ye TV kis school ka hai — har school ka apna TV (migration 015)
//   /display?school=<id>  → wahi school
//   /display?screen=<id>  → us registered TV ka school
//   /display              → pehla (purana / default) school
const TvSchoolContext = createContext<string | null>(null);

export const TvSchoolProvider = TvSchoolContext.Provider;

/** Is TV ka school id (Supabase na ho to null → bina filter) */
export function useTvSchoolId(): string | null {
  return useContext(TvSchoolContext);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function schoolIdFrom(params: URLSearchParams): string | null {
  const v = params.get("school");
  return v && UUID.test(v) ? v : null;
}

/** URL se school dhoondo; ready = pata chal gaya (tab tak TV kaala rahe) */
export function useResolveSchoolId(params: URLSearchParams): { schoolId: string | null; ready: boolean } {
  const fromUrl = schoolIdFrom(params);
  const screen = params.get("screen");
  const screenId = screen && UUID.test(screen) ? screen : null;
  const [resolved, setResolved] = useState<{ key: string; id: string | null } | null>(null);
  const key = `${screenId ?? ""}`;

  useEffect(() => {
    if (fromUrl || !isSupabaseConfigured) return;
    const supabase = createClient();
    let cancelled = false;
    (async () => {
      let id: string | null = null;
      if (screenId) {
        const { data } = await supabase.from("screens").select("school_id").eq("id", screenId).maybeSingle();
        id = (data?.school_id as string | undefined) ?? null;
      }
      if (!id) {
        const { data } = await supabase.from("school_settings").select("school_id").order("id").limit(1).maybeSingle();
        id = (data?.school_id as string | undefined) ?? null;
      }
      if (!cancelled) setResolved({ key, id });
    })();
    return () => {
      cancelled = true;
    };
  }, [fromUrl, screenId, key]);

  if (fromUrl) return { schoolId: fromUrl, ready: true };
  if (!isSupabaseConfigured) return { schoolId: null, ready: true };
  if (resolved?.key === key) return { schoolId: resolved.id, ready: true };
  return { schoolId: null, ready: false };
}
