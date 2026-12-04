// School ki details + TV settings — Admin Panel → School Settings se badalti hain

export type TickerSpeed = "slow" | "normal" | "fast";

export interface SchoolSettings {
  school_name: string;
  tagline: string | null;
  logo_url: string | null;
  logo_path: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  ticker_message: string | null;
  // migration 008
  require_approval: boolean;
  slide_seconds: number;
  ticker_speed: TickerSpeed;
  sleep_start: string | null; // "18:00:00"
  sleep_end: string | null; // "07:00:00"
  // migration 009 — Idle Screen
  idle_thought?: boolean;
  idle_fact?: boolean;
  idle_weather?: boolean;
  idle_news?: boolean;
  idle_between_notices?: boolean;
  builtin_content?: boolean;
  // migration 011 — saade /display ka split-screen layout
  default_layout?: string | null;
  default_zones?: string[] | null;
  // migration 018 — TV Screen mode: saare box ek saath ya ek-ek box fullscreen
  display_mode?: DisplayMode | null;
  fullscreen_seconds?: number | null;
  // migration 019 — fullscreen mein gallery ka video poora chale, phir agla box
  fullscreen_wait_video?: boolean | null;
}

export type DisplayMode = "board" | "fullscreen";
export const FULLSCREEN_SECONDS_OPTIONS = [3, 5, 8, 10, 15, 20, 30];

// Database se kuch na mile (ya migration na chala ho) to ye dikhega
export const DEFAULT_SCHOOL: SchoolSettings = {
  school_name: "Your School Name",
  tagline: "Digital Notice Board",
  logo_url: null,
  logo_path: null,
  address: null,
  phone: null,
  email: null,
  website: null,
  ticker_message: null,
  require_approval: false,
  slide_seconds: 10,
  ticker_speed: "normal",
  sleep_start: null,
  sleep_end: null,
};

// "*" — taaki naye columns (migration 008) na hon tab bhi query fail na ho
export const SCHOOL_COLUMNS = "*";

export const LOGO_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

/** Ticker ek chakkar kitne second mein (slow = dheere) */
export const TICKER_SECONDS: Record<TickerSpeed, number> = { slow: 60, normal: 40, fast: 25 };

/** Abhi TV ka "sleep time" hai? (jaise 18:00 se 07:00 — raat ko sirf clock) */
export function isSleepTime(now: Date, start: string | null, end: string | null): boolean {
  if (!start || !end) return false;
  const toMin = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + (m || 0);
  };
  const cur = now.getHours() * 60 + now.getMinutes();
  const s = toMin(start);
  const e = toMin(end);
  if (s === e) return false;
  return s < e ? cur >= s && cur < e : cur >= s || cur < e; // raat bhar (18:00 → 07:00) bhi chale
}
