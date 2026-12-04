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

const SAVED_KEY = "tv-school-id"; // aakhri baar jo school dikhaya
const DEVICE_KEY = "tv-device-id"; // is TV ka apna secret id (pairing code ke liye)
const PAIRED_KEY = "tv-paired-school"; // code se juda school (disconnect pakadne ke liye)
const POLL_UNPAIRED_MS = 4000; // code dikh raha ho to jaldi check (admin ne daala?)
const POLL_PAIRED_MS = 60000; // juda ho to har minute (disconnect hua?)

function store(key: string, value?: string | null): string | null {
  try {
    if (value === undefined) return localStorage.getItem(key);
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
  return null;
}

function savedSchool(): string | null {
  const v = store(SAVED_KEY);
  return v && UUID.test(v) ? v : null;
}

function deviceId(): string | null {
  let id = store(DEVICE_KEY);
  if (id && UUID.test(id)) return id;
  try {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    return null;
  }
}

export interface TvPairing {
  code: string;
  expiresAt: string | null;
}

interface Resolved {
  key: string;
  id: string | null;
  pairing: TvPairing | null; // null = pairing chal nahi raha (migration 020 baaki) → login wala tarika
}

/**
 * Ye TV kis school ka hai; ready = pata chal gaya (tab tak TV kaala rahe)
 *   1. /display?school=<id> ya ?screen=<id>
 *   2. 📺 Pairing code se juda school (Admin Panel → Screen → Connect TV)
 *   3. Is browser mein jo admin login hai, uska school (aur yaad rakho)
 *   4. Pichli baar yaad kiya hua school
 *   5. Kuch nahi → TV pe pairing code (ya "ek baar login karo") dikhe
 */
export function useResolveSchoolId(params: URLSearchParams): {
  schoolId: string | null;
  ready: boolean;
  needsLogin: boolean;
  pairing: TvPairing | null;
} {
  const fromUrl = schoolIdFrom(params);
  const screen = params.get("screen");
  const screenId = screen && UUID.test(screen) ? screen : null;
  const [resolved, setResolved] = useState<Resolved | null>(null);
  const key = `${screenId ?? ""}`;

  useEffect(() => {
    if (fromUrl || !isSupabaseConfigured) return;
    const supabase = createClient();
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function resolve() {
      clearTimeout(timer);
      let id: string | null = null;
      let pairing: TvPairing | null = null;
      let paired = false;

      if (screenId) {
        const { data } = await supabase.from("screens").select("school_id").eq("id", screenId).maybeSingle();
        id = (data?.school_id as string | undefined) ?? null;
      }

      if (!id) {
        const device = deviceId();
        if (device) {
          const { data, error } = await supabase.rpc("tv_pair_start", { p_device: device });
          const row = Array.isArray(data) ? (data[0] as { code: string | null; expires_at: string | null; school_id: string | null } | undefined) : undefined;
          if (!error && row) {
            if (row.school_id && UUID.test(row.school_id)) {
              id = row.school_id;
              paired = true;
              store(PAIRED_KEY, id);
              store(SAVED_KEY, id);
            } else {
              // Admin ne disconnect kiya → yaad kiya school bhi bhool jao, code dikhao
              if (store(PAIRED_KEY)) {
                store(PAIRED_KEY, null);
                store(SAVED_KEY, null);
              }
              if (row.code) pairing = { code: row.code, expiresAt: row.expires_at };
            }
          }
        }
      }

      if (!id) {
        const { data: auth } = await supabase.auth.getUser();
        if (auth.user) {
          const { data } = await supabase.rpc("my_school_id");
          if (typeof data === "string" && UUID.test(data)) {
            id = data;
            store(SAVED_KEY, data);
          }
        }
      }
      if (!id) id = savedSchool();
      if (cancelled) return;

      setResolved((prev) =>
        prev && prev.key === key && prev.id === id && prev.pairing?.code === pairing?.code ? prev : { key, id, pairing },
      );
      // Code dikh raha → jaldi check; juda hua → har minute (disconnect pakadne ke liye)
      if (!screenId && (pairing || paired)) timer = setTimeout(resolve, paired ? POLL_PAIRED_MS : POLL_UNPAIRED_MS);
    }

    void resolve();
    // Is browser mein koi aur school ka admin login kare → TV usi school pe aa jaye
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") void resolve();
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, [fromUrl, screenId, key]);

  if (fromUrl) return { schoolId: fromUrl, ready: true, needsLogin: false, pairing: null };
  if (!isSupabaseConfigured) return { schoolId: null, ready: true, needsLogin: false, pairing: null };
  if (resolved?.key === key) return { schoolId: resolved.id, ready: true, needsLogin: !resolved.id, pairing: resolved.id ? null : resolved.pairing };
  return { schoolId: null, ready: false, needsLogin: false, pairing: null };
}
