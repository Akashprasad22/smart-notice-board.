// SIRF server pe — weather (Open-Meteo) aur student news (RSS) laana, saaf karna, cache karna
import { createClient as createSupabase } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/config";
import type { WeatherData } from "@/lib/weather";

const CACHE_SECONDS = 1800; // 30 minute
const WEATHER_CACHE_SECONDS = 600; // 10 minute (mausam jaldi badle)
const UA = { "User-Agent": "SmartNoticeBoard/1.0 (school notice board)" };

export const NEWS_SOURCES: Record<string, { name: string; url: string }> = {
  hindu: { name: "The Hindu · Education", url: "https://www.thehindu.com/education/feeder/default.rss" },
  toi: { name: "Times of India · Education", url: "https://timesofindia.indiatimes.com/rssfeeds/913168846.cms" },
  express: { name: "Indian Express · Education", url: "https://indianexpress.com/section/education/feed/" },
  studentSports: { name: "Indian Express · Sports", url: "https://indianexpress.com/section/sports/feed/" },
  exams: { name: "Indian Express · Exams", url: "https://indianexpress.com/section/education/exams/feed/" },
  currentAffairs: { name: "Indian Express · Current Affairs", url: "https://indianexpress.com/section/upsc-current-affairs/feed/" },
  science: { name: "Indian Express · Science", url: "https://indianexpress.com/section/technology/science/feed/" },
  google: {
    name: "Google News · Students",
    url: "https://news.google.com/rss/search?q=students+education+india&hl=en-IN&gl=IN&ceid=IN:en",
  },
};

// School TV pe ye shabd wali khabrein kabhi nahi (bachchon ke liye theek nahi)
const ALWAYS_BLOCK = [
  "murder", "rape", "raped", "suicide", "killed", "kill", "dies", "died", "death", "dead", "molest", "assault",
  "stabbed", "shot", "terror", "bomb", "blast", "abuse", "sexual", "porn", "drug", "arrested", "crime", "accident",
  "attack", "violence", "riot", "body found",
];

/** Public settings (anon key) — TV routes ke liye, bina login ke. schoolId na ho → default (pehla) school */
async function publicSettings(schoolId?: string | null): Promise<Record<string, unknown> | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = createSupabase(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  const query = supabase.from("school_settings").select("*");
  const { data } = isSchoolId(schoolId)
    ? await query.eq("school_id", schoolId).maybeSingle()
    : await query.order("id").limit(1).maybeSingle();
  return data ?? null;
}

export function isSchoolId(v: unknown): v is string {
  return typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

// ------------------------------- Weather -------------------------------

export async function getWeather(schoolId?: string | null): Promise<WeatherData | null> {
  const s = await publicSettings(schoolId);
  if (!s) return null;
  // 1. School ka Address (Admin Panel → Settings) — address badlo, weather bhi badle
  // 2. Address na ho / na mile → Idle Screen mein chuna hua sheher
  let lat = NaN;
  let lon = NaN;
  let place = "";
  const hit = await placeFromAddress(String(s.address ?? ""));
  if (hit) {
    ({ lat, lon } = hit);
    place = hit.short;
  } else if (s.weather_lat !== null && s.weather_lat !== undefined) {
    lat = Number(s.weather_lat);
    lon = Number(s.weather_lon);
    place = String(s.weather_place ?? "");
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto&forecast_days=6";
  const res = await fetch(url, { headers: UA, next: { revalidate: WEATHER_CACHE_SECONDS } });
  if (!res.ok) return null;
  const j = (await res.json()) as {
    current?: { temperature_2m: number; apparent_temperature: number; relative_humidity_2m: number; weather_code: number; is_day: number };
    daily?: { time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[]; sunrise: string[]; sunset: string[] };
  };
  if (!j.current || !j.daily) return null;

  const hhmm = (iso?: string) => (iso ? iso.slice(11, 16) : null);
  return {
    place,
    temp: Math.round(j.current.temperature_2m),
    feelsLike: Math.round(j.current.apparent_temperature),
    humidity: Math.round(j.current.relative_humidity_2m),
    code: j.current.weather_code,
    isDay: j.current.is_day === 1,
    sunrise: hhmm(j.daily.sunrise[0]),
    sunset: hhmm(j.daily.sunset[0]),
    // Aaj ke baad ke 5 din
    days: j.daily.time.slice(1, 6).map((date, i) => ({
      date,
      code: j.daily!.weather_code[i + 1],
      max: Math.round(j.daily!.temperature_2m_max[i + 1]),
      min: Math.round(j.daily!.temperature_2m_min[i + 1]),
    })),
  };
}

/** Address ("12 Park Street, Kolkata, West Bengal") → pehla mila sheher. Poora address, phir har hissa try. 1 din cache. */
async function placeFromAddress(address: string): Promise<{ lat: number; lon: number; short: string } | null> {
  const parts = address.split(/[,\n]/).map((p) => p.trim()).filter((p) => p.length >= 3 && !/^\d+$/.test(p));
  const tries = [...new Set([address.trim(), ...parts])].filter(Boolean).slice(0, 4);
  for (const name of tries) {
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=en&format=json`;
      const res = await fetch(url, { headers: UA, next: { revalidate: 86_400 }, signal: AbortSignal.timeout(8000) });
      if (!res.ok) continue;
      const j = (await res.json()) as { results?: { name: string; admin1?: string; latitude: number; longitude: number }[] };
      const r = j.results?.[0];
      if (r) return { lat: r.latitude, lon: r.longitude, short: [r.name, r.admin1].filter(Boolean).join(", ") };
    } catch {
      // agla hissa try karo
    }
  }
  return null;
}

/** Admin: sheher ka naam → lat/lon (Open-Meteo geocoding) */
export async function geocodePlace(name: string) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=5&language=en&format=json`;
  const res = await fetch(url, { headers: UA, cache: "no-store" });
  if (!res.ok) return [];
  const j = (await res.json()) as {
    results?: { name: string; admin1?: string; country?: string; latitude: number; longitude: number }[];
  };
  return (j.results ?? []).map((r) => ({
    label: [r.name, r.admin1, r.country].filter(Boolean).join(", "),
    short: [r.name, r.admin1].filter(Boolean).join(", "),
    lat: r.latitude,
    lon: r.longitude,
  }));
}

// -------------------------------- News --------------------------------

export type NewsItem = { title: string; summary: string; image: string | null; source: string; link: string; date: string | null };

function decode(s: string) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;|&#8217;|&rsquo;/g, "'")
    .replace(/&#8216;|&lsquo;/g, "'")
    .replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"')
    .replace(/&#8211;|&ndash;/g, "–")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function tag(item: string, name: string) {
  const m = item.match(new RegExp(`<(?:[\\w.-]+:)?${name}\\b[^>]*>([\\s\\S]*?)</(?:[\\w.-]+:)?${name}\\s*>`, "i"));
  return m ? m[1] : "";
}

function parseFeed(xml: string, sourceName: string): NewsItem[] {
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? [];
  return items.map((it) => {
    const rawDesc = tag(it, "description");
    const descHtml = rawDesc.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
    const image =
      it.match(/<media:content[^>]+url="([^"]+)"/i)?.[1] ??
      it.match(/<media:thumbnail[^>]+url="([^"]+)"/i)?.[1] ??
      it.match(/<enclosure[^>]+url="([^"]+)"/i)?.[1] ??
      descHtml.match(/<img[^>]+src="([^"]+)"/i)?.[1] ??
      null;
    let title = decode(tag(it, "title"));
    // Google News: "Headline - Source Name"
    let source = sourceName;
    const gSource = decode(tag(it, "source"));
    if (gSource) {
      source = gSource;
      title = title.replace(new RegExp(`\\s+-\\s+${gSource.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), "");
    }
    let summary = decode(rawDesc);
    if (summary.startsWith(title)) summary = summary.slice(title.length).trim();
    if (summary.length > 260) summary = summary.slice(0, 257).replace(/\s\S*$/, "") + "…";
    return {
      title,
      summary,
      image: image && /^https:\/\//.test(image) ? image : null,
      source,
      link: decode(tag(it, "link")),
      date: decode(tag(it, "pubDate")) || null,
    };
  });
}

export async function getNews(limit = 8, schoolId?: string | null): Promise<NewsItem[]> {
  const s = await publicSettings(schoolId);
  const selected = Array.isArray(s?.news_sources) ? (s!.news_sources as string[]) : ["hindu", "toi", "express"];
  // Keep student-friendly topics available even when saved settings predate these feeds.
  const keys = [...new Set(["studentSports", "exams", "currentAffairs", "science", ...selected])].filter(
    (k) => k in NEWS_SOURCES,
  );
  const extraBlock = String(s?.news_blocklist ?? "")
    .split(/[,\n]/)
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean);
  const block = [...ALWAYS_BLOCK, ...extraBlock];

  const lists = await Promise.all(
    keys.map(async (k) => {
      try {
        const res = await fetch(NEWS_SOURCES[k].url, {
          headers: UA,
          next: { revalidate: CACHE_SECONDS },
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) return [];
        return parseFeed(await res.text(), NEWS_SOURCES[k].name).slice(0, 15);
      } catch {
        return [];
      }
    }),
  );

  const seen = new Set<string>();
  const safe = (n: NewsItem) => {
    const text = `${n.title} ${n.summary}`.toLowerCase();
    return !block.some((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(text));
  };

  // Har source se baari-baari (sirf ek source se saari khabrein na aayein)
  const merged: NewsItem[] = [];
  for (let i = 0; merged.length < limit && lists.some((l) => l[i]); i++) {
    for (const l of lists) {
      const n = l[i];
      if (!n || !n.title || merged.length >= limit) continue;
      const key = n.title.toLowerCase().slice(0, 60);
      if (seen.has(key) || !safe(n)) continue;
      seen.add(key);
      merged.push(n);
    }
  }
  return merged;
}
