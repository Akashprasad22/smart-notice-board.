"use client";

/* eslint-disable @next/next/no-img-element -- news photos RSS se aate hain */

import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { pickDaily, type DailyItem, type DailyRow } from "@/lib/daily-content";
import { isDaytime, weatherBackground, weatherInfo, type WeatherData } from "@/lib/weather";
import type { SchoolSettings } from "@/lib/school";
import { categoryThemes } from "@/lib/themes";
import { ThemeBackground } from "./theme-background";
import { SchoolLogo } from "./school-logo";
import { calendarLabel, type CalendarItem } from "./use-tv-data";
import { useTvSchoolId } from "./tv-school";

type NewsItem = { title: string; summary: string; image: string | null; source: string; link: string };

export type IdleFlags = {
  idle_thought?: boolean;
  idle_fact?: boolean;
  idle_weather?: boolean;
  idle_news?: boolean;
  idle_between_notices?: boolean;
  builtin_content?: boolean;
};

export type IdleData = { thought: DailyItem | null; fact: DailyItem | null; weather: WeatherData | null; news: NewsItem[]; newsLoaded: boolean };

const REFRESH_MS = 10 * 60_000;

/** Idle screen ka data: aaj ka thought/fact, weather har 10 min, news har 30 min refresh */
export function useIdleData(flags: IdleFlags): IdleData {
  const [rows, setRows] = useState<DailyRow[]>([]);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [newsLoaded, setNewsLoaded] = useState(false);
  const [day, setDay] = useState(() => new Date().toDateString());
  const wantWeather = flags.idle_weather !== false;
  const wantNews = flags.idle_news !== false;
  const schoolId = useTvSchoolId();
  const schoolQuery = schoolId ? `?school=${schoolId}` : "";

  // Admin ke thoughts/facts (realtime)
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = createClient();
    let cancelled = false;
    async function load() {
      let query = supabase.from("daily_content").select("id, kind, text, author, show_on").eq("active", true);
      if (schoolId) query = query.eq("school_id", schoolId);
      const { data } = await query;
      if (!cancelled && data) setRows(data as DailyRow[]);
    }
    load();
    const channel = supabase
      .channel("daily-content-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "daily_content" }, () => load())
      .subscribe();
    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [schoolId]);

  // Weather + news (server cache se)
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (wantWeather) {
        const w = await fetch(`/api/tv/weather${schoolQuery}`).then((r) => r.json()).catch(() => null);
        if (!cancelled) setWeather(w?.weather ?? null);
      }
      if (wantNews) {
        const n = await fetch(`/api/tv/news${schoolQuery}`).then((r) => r.json()).catch(() => null);
        if (!cancelled) {
          setNews(Array.isArray(n?.news) ? n.news : []);
          setNewsLoaded(true);
        }
      }
      if (!cancelled) setDay(new Date().toDateString()); // aadhi raat ke baad naya thought
    }
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [wantWeather, wantNews, schoolQuery]);

  return useMemo(() => {
    const now = new Date(day);
    const builtin = flags.builtin_content !== false;
    return {
      thought: flags.idle_thought !== false ? pickDaily("thought", rows, builtin, now) : null,
      fact: flags.idle_fact !== false ? pickDaily("fact", rows, builtin, now) : null,
      weather: wantWeather ? weather : null,
      news: wantNews ? news : [],
      newsLoaded: !wantNews || newsLoaded,
    };
  }, [rows, weather, news, newsLoaded, day, flags.idle_thought, flags.idle_fact, flags.builtin_content, wantWeather, wantNews]);
}

type Slide =
  | { kind: "welcome" }
  | { kind: "thought"; item: DailyItem }
  | { kind: "fact"; item: DailyItem }
  | { kind: "weather"; data: WeatherData }
  | { kind: "news"; item: NewsItem };

export function buildIdleSlides(data: IdleData, includeWelcome: boolean): Slide[] {
  const s: Slide[] = includeWelcome ? [{ kind: "welcome" }] : [];
  if (data.thought) s.push({ kind: "thought", item: data.thought });
  if (data.weather) s.push({ kind: "weather", data: data.weather });
  // News ke beech mein fact, taaki ek jaisi slides lagatar na aayen
  const news = data.news.slice(0, 6).map((item) => ({ kind: "news", item }) as Slide);
  s.push(...news.slice(0, 2));
  if (data.fact) s.push({ kind: "fact", item: data.fact });
  s.push(...news.slice(2));
  return s;
}

// ----------------------------------------------------------------------------

function Clock({ now }: { now: Date | null }) {
  if (!now) return null;
  return (
    <div className="absolute bottom-[5vh] right-[4vw] z-10 text-right [text-shadow:0_0.3vw_1.5vw_rgba(0,0,0,0.5)]">
      <p className="text-[2vw] font-medium text-white/90">
        {now.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
      </p>
      <p className="text-[5vw] font-light leading-none tracking-tight">
        {now.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }).toUpperCase()}
      </p>
    </div>
  );
}

function Brand({ school }: { school: SchoolSettings }) {
  return (
    <div className="absolute left-[4vw] top-[4vh] z-10 flex items-center gap-[1vw] [text-shadow:0_0.2vw_1vw_rgba(0,0,0,0.5)]">
      <SchoolLogo url={school.logo_url} className="h-[3.4vw] w-[3.4vw] text-[2.6vw]" />
      <p className="text-[1.6vw] font-bold">{school.school_name}</p>
    </div>
  );
}

function ThoughtSlide({ item }: { item: DailyItem }) {
  return (
    <div className="relative flex h-full flex-col items-center justify-center px-[10vw] text-center">
      <div className="absolute inset-0" style={{ background: "radial-gradient(ellipse at 50% 30%, #4f46e5 0%, #1e1b4b 55%, #020617 100%)" }} />
      <div className="absolute left-[8vw] top-[12vh] text-[22vw] leading-none text-white/10 font-serif">“</div>
      <div className="relative animate-notice-in">
        <p className="text-[max(1.6vw,1.8vh)] font-bold uppercase tracking-[0.35em] text-amber-300">💡 Thought of the Day</p>
        <p className="mt-[5vh] font-serif text-[max(4vw,4.2vh)] font-semibold leading-[1.25] [text-shadow:0_0.3vw_1.5vw_rgba(0,0,0,0.5)]">
          “{item.text}”
        </p>
        {item.author && <p className="mt-[4vh] text-[max(2vw,2.4vh)] text-white/80">— {item.author}</p>}
      </div>
    </div>
  );
}

function FactSlide({ item }: { item: DailyItem }) {
  return (
    <div className="relative flex h-full items-center px-[8vw]">
      <ThemeBackground theme={categoryThemes.exam} seed={`fact-${item.text.length}`} />
      <div className="relative grid w-full grid-cols-1 items-center gap-[5vw] animate-notice-in [@media(min-aspect-ratio:4/3)]:grid-cols-[1fr_22vw]">
        <div>
          <p className="inline-block rounded-full bg-yellow-300 px-[1.5vw] py-[0.6vh] text-[max(1.5vw,1.8vh)] font-black uppercase tracking-widest text-slate-900">
            🧠 Quick Fact
          </p>
          <p className="mt-[3vh] text-[max(2.2vw,2.6vh)] font-semibold text-sky-200">Did you know?</p>
          <p className="mt-[2vh] text-[max(3.6vw,4vh)] font-black leading-[1.15] [text-shadow:0_0.3vw_1.5vw_rgba(0,0,0,0.5)]">{item.text}</p>
        </div>
        <div className="hidden h-[22vw] w-[22vw] items-center justify-center rounded-full bg-white/10 text-[11vw] [@media(min-aspect-ratio:4/3)]:flex ring-1 ring-white/30 backdrop-blur-md">
          🔭
        </div>
      </div>
    </div>
  );
}

function WeatherSlide({ data }: { data: WeatherData }) {
  const isDay = isDaytime(data);
  const now = weatherInfo(data.code, isDay);
  return (
    <div className="relative h-full px-[8vw] pt-[16vh]" style={{ background: weatherBackground(data.code, isDay) }}>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_20%,rgba(255,255,255,0.25),transparent_55%)]" />
      <div className="relative animate-notice-in [text-shadow:0_0.3vw_1.5vw_rgba(0,0,0,0.35)]">
        <div className="flex items-end gap-[1.5vw]">
          <span className="text-[7vw] leading-none">{now.icon}</span>
          <span className="text-[8vw] font-light leading-none">{data.temp}°</span>
          <span className="mb-[1.5vh] text-[3vw]">C · {now.label}</span>
        </div>
        {data.place && <p className="mt-[1.5vh] text-[2.2vw] font-semibold">📍 {data.place}</p>}
        {(data.sunrise || data.sunset) && (
          <p className="mt-[1.5vh] inline-flex gap-[1.5vw] rounded-full border border-white/40 px-[1.5vw] py-[0.6vh] text-[1.5vw]">
            {data.sunrise && <span>🌅 {data.sunrise}</span>}
            {data.sunset && <span>🌇 {data.sunset}</span>}
          </p>
        )}

        <div className="mt-[6vh] flex flex-wrap items-stretch gap-[2vw]">
          <div className="flex items-center gap-[2vw] rounded-[1.5vw] border border-white/40 bg-white/10 px-[2.5vw] py-[2.5vh] backdrop-blur-md">
            <div>
              <p className="text-[1.3vw] text-white/80">Feels like</p>
              <p className="text-[2.6vw] font-semibold">🌡️ {data.feelsLike}°C</p>
            </div>
            <div className="h-[8vh] w-px bg-white/40" />
            <div>
              <p className="text-[1.3vw] text-white/80">Humidity</p>
              <p className="text-[2.6vw] font-semibold">💧 {data.humidity}%</p>
            </div>
          </div>
          {data.days.map((d) => {
            const info = weatherInfo(d.code, true);
            const [y, m, dd] = d.date.split("-").map(Number);
            return (
              <div
                key={d.date}
                className="flex w-[max(9vw,12vh)] flex-col items-center justify-center rounded-[1.5vw] border border-white/40 bg-white/10 py-[2vh] backdrop-blur-md"
              >
                <p className="text-[1.5vw] font-semibold">
                  {new Date(y, m - 1, dd).toLocaleDateString("en-IN", { weekday: "short" })}
                </p>
                <p className="my-[1vh] text-[3vw] leading-none">{info.icon}</p>
                <p className="text-[1.5vw] font-semibold">
                  {d.max}°/<span className="text-white/70">{d.min}°</span>
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function NewsSlide({ item }: { item: NewsItem }) {
  const [qr, setQr] = useState<string>();
  useEffect(() => {
    let cancelled = false;
    if (!/^https?:\/\//.test(item.link)) return;
    QRCode.toDataURL(item.link, { margin: 1, width: 300 })
      .then((d) => {
        if (!cancelled) setQr(d);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [item.link]);

  return (
    <div className="relative h-full" style={{ background: "radial-gradient(ellipse at 30% 40%, #475569 0%, #1e293b 45%, #020617 100%)" }}>
      <div className={`relative grid h-full items-center gap-[4vw] px-[6vw] grid-cols-1 ${item.image ? "[@media(min-aspect-ratio:4/3)]:grid-cols-[42vw_1fr]" : ""}`}>
        {item.image && (
          <div className="animate-notice-in overflow-hidden rounded-[1.5vw] border border-white/30 shadow-2xl">
            <img src={item.image} alt="" className="aspect-video w-full object-cover" referrerPolicy="no-referrer" />
          </div>
        )}
        <div className="animate-notice-in pb-[8vh] [animation-delay:0.15s] [text-shadow:0_0.3vw_1.5vw_rgba(0,0,0,0.4)]">
          <p className="inline-block rounded-full bg-red-600 px-[1.2vw] py-[0.5vh] text-[1.2vw] font-bold uppercase tracking-widest">
            📰 Student News
          </p>
          <h2 className={`mt-[3vh] font-extrabold leading-[1.15] ${item.image ? "text-[max(2.8vw,3vh)]" : "text-[max(4vw,3.6vh)]"}`}>{item.title}</h2>
          {item.summary && <p className="mt-[3vh] text-[max(1.7vw,2vh)] leading-relaxed text-white/85">{item.summary}</p>}
          <div className="mt-[4vh] flex items-center gap-[1.5vw]">
            {qr && <img src={qr} alt="QR code" className="h-[7vw] w-[7vw] rounded-[0.5vw] bg-white p-[0.3vw]" />}
            <div className="text-[1.3vw] text-white/70">
              <p>Source: {item.source}</p>
              {qr && <p className="font-semibold text-white">📱 Scan to read the full story</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function WelcomeSlide({
  school,
  calendar,
  now,
  loading,
}: {
  school: SchoolSettings;
  calendar: CalendarItem[];
  now: Date | null;
  loading: boolean;
}) {
  return (
    <div className="relative flex h-full flex-col items-center justify-center gap-[2vh] text-center">
      <ThemeBackground theme={categoryThemes.general} seed="idle" />
      <SchoolLogo url={school.logo_url} className="relative h-[16vh] w-[16vh] text-[8vw]" />
      <p className="relative px-[4vw] text-[3.5vw] font-bold">{school.school_name}</p>
      {school.tagline && <p className="relative -mt-[1.5vh] text-[1.6vw] text-white/70">{school.tagline}</p>}
      <p className="relative text-[1.8vw] text-white/60">{loading ? "Loading notices..." : "No new notices right now"}</p>
      {calendar.length > 0 && (
        <div className="relative mt-[3vh] rounded-[1.2vw] bg-white/10 px-[2.5vw] py-[2vh] text-left backdrop-blur-md">
          <p className="mb-[1vh] text-[1.3vw] font-bold uppercase tracking-widest text-white/60">Coming up</p>
          <ul className="space-y-[0.8vh] text-[1.7vw]">
            {calendar.slice(0, 4).map((c) => (
              <li key={c.id}>{calendarLabel(c, now)}</li>
            ))}
          </ul>
        </div>
      )}
      {(school.address || school.phone || school.website) && (
        <div className="relative mt-[3vh] flex flex-wrap justify-center gap-x-[2.5vw] gap-y-[1vh] px-[4vw] text-[1.4vw] text-white/70">
          {school.address && <span>📍 {school.address}</span>}
          {school.phone && <span>📞 {school.phone}</span>}
          {school.website && <span>🌐 {school.website.replace(/^https?:\/\//, "")}</span>}
        </div>
      )}
    </div>
  );
}

/**
 * Jab koi notice na ho: Welcome → Thought → Weather → News → Fact → News… apne aap ghoomta hai.
 * `fixedIndex` diya ho (notices ke beech ek slide) to sirf wahi ek slide.
 */
export function IdleScreen({
  school,
  data,
  calendar,
  now,
  loading,
  seconds,
  fixedIndex,
  only,
  chrome = true,
}: {
  school: SchoolSettings;
  data: IdleData;
  calendar: CalendarItem[];
  now: Date | null;
  loading: boolean;
  seconds: number;
  fixedIndex?: number;
  /** Split zone: "weather" | "thought" (thought+fact) | "news" | "all" */
  only?: string;
  /** false = split zone ka hissa: school naam/clock bahar wale header mein hai */
  chrome?: boolean;
}) {
  const slides = useMemo(() => {
    const all = buildIdleSlides(data, fixedIndex === undefined && chrome);
    const wanted =
      only === "weather"
        ? all.filter((s) => s.kind === "weather")
        : only === "thought"
          ? all.filter((s) => s.kind === "thought" || s.kind === "fact")
          : only === "news"
            ? all.filter((s) => s.kind === "news")
            : all;
    // Jo chahiye wo na mile (jaise weather set nahi) → baaki idle slides, phir welcome
    if (wanted.length) return wanted;
    if (all.length) return all;
    return [{ kind: "welcome" } as Slide];
  }, [data, fixedIndex, only, chrome]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (fixedIndex !== undefined || slides.length <= 1) return;
    const id = setTimeout(() => setTick((t) => t + 1), Math.max(12, seconds * 1.5) * 1000);
    return () => clearTimeout(id);
  }, [tick, slides.length, seconds, fixedIndex]);

  if (slides.length === 0) return null;
  const i = fixedIndex !== undefined ? fixedIndex : tick;
  const slide = slides[((i % slides.length) + slides.length) % slides.length];
  const key = `${slide.kind}-${i}`;

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-black text-white">
      <div key={key} className="absolute inset-0">
        {slide.kind === "welcome" && <WelcomeSlide school={school} calendar={calendar} now={now} loading={loading} />}
        {slide.kind === "thought" && <ThoughtSlide item={slide.item} />}
        {slide.kind === "fact" && <FactSlide item={slide.item} />}
        {slide.kind === "weather" && <WeatherSlide data={slide.data} />}
        {slide.kind === "news" && <NewsSlide item={slide.item} />}
      </div>
      {slide.kind !== "welcome" && chrome && (
        <>
          <Brand school={school} />
          <Clock now={now} />
        </>
      )}
    </main>
  );
}
