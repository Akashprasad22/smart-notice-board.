"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

// 🏫 Ye TV kis school ka hai — har school ka apna TV (migration 015)
//   /display?school=<id>  → wahi school
//   /display?screen=<id>  → us registered TV ka school
//   /display              → is browser mein login admin ka school (ek hi link sab schools ke liye)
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

const SAVED_KEY = "tv-school-id";

function savedSchool(): string | null {
  try {
    const v = localStorage.getItem(SAVED_KEY);
    return v && UUID.test(v) ? v : null;
  } catch {
    return null;
  }
}

/**
 * URL se school dhoondo; ready = pata chal gaya (tab tak TV kaala rahe)
 *   1. /display?school=<id> ya ?screen=<id>
 *   2. Is browser mein jo admin login hai, uska school (aur yaad rakho)
 *   3. Pichli baar yaad kiya hua school (logout ke baad bhi TV chalta rahe)
 *   4. Kuch nahi → needsLogin (TV pe "ek baar login karo" dikhe)
 */
export function useResolveSchoolId(params: URLSearchParams): { schoolId: string | null; ready: boolean; needsLogin: boolean } {
  const fromUrl = schoolIdFrom(params);
  const screen = params.get("screen");
  const screenId = screen && UUID.test(screen) ? screen : null;
  const [resolved, setResolved] = useState<{ key: string; id: string | null } | null>(null);
  const key = `${screenId ?? ""}`;

  useEffect(() => {
    if (fromUrl || !isSupabaseConfigured) return;
    const supabase = createClient();
    let cancelled = false;
    async function resolve() {
      let id: string | null = null;
      if (screenId) {
        const { data } = await supabase.from("screens").select("school_id").eq("id", screenId).maybeSingle();
        id = (data?.school_id as string | undefined) ?? null;
      }
      if (!id) {
        const { data: auth } = await supabase.auth.getUser();
        if (auth.user) {
          const { data } = await supabase.rpc("my_school_id");
          if (typeof data === "string" && UUID.test(data)) {
            id = data;
            try {
              localStorage.setItem(SAVED_KEY, data);
            } catch {}
          }
        }
      }
      if (!id) id = savedSchool();
      if (!cancelled) setResolved({ key, id });
    }
    void resolve();
    // Is browser mein koi aur school ka admin login kare → TV usi school pe aa jaye
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") void resolve();
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [fromUrl, screenId, key]);

  if (fromUrl) return { schoolId: fromUrl, ready: true, needsLogin: false };
  if (!isSupabaseConfigured) return { schoolId: null, ready: true, needsLogin: false };
  if (resolved?.key === key) return { schoolId: resolved.id, ready: true, needsLogin: !resolved.id };
  return { schoolId: null, ready: false, needsLogin: false };
}
