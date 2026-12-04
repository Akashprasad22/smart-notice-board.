"use client";

/* eslint-disable @next/next/no-img-element -- notice media URLs can be external */

import type { Notice } from "@/lib/types";
import type { SchoolSettings } from "@/lib/school";
import { pickWordOfDay, todayYmd } from "@/lib/daily-content";
import type { WeatherData } from "@/lib/weather";
import type { CalendarItem } from "./use-tv-data";
import { calendarLabel } from "./use-tv-data";
import { isDaytime, weatherInfo } from "@/lib/weather";
import { SchoolLogo } from "./school-logo";
import { useCallback, useEffect, useState } from "react";
import { categoryThemes } from "@/lib/themes";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isVideoPath } from "@/lib/media";
import { useTvSchoolId } from "./tv-school";

type TickerItem = { title: string; source: string };
type SchoolNewsItem = { id: string; title: string; summary: string; category: string };
type GalleryPhoto = { id: string; title: string; media_url: string };

function Glyph({ children }: { children: React.ReactNode }) {
  return <span aria-hidden className="text-[1.45em] leading-none">{children}</span>;
}

export function SchoolBoard({ school, notices, calendar, weather, now, loading }: {
  school: SchoolSettings; notices: Notice[]; calendar: CalendarItem[]; weather: WeatherData | null;
  now: Date | null; loading: boolean;
}) {
  const word = pickWordOfDay(now ?? new Date());
  // 🏫 Is TV ka school — news/gallery/weather sirf isi school ke
  const schoolId = useTvSchoolId();
  const schoolQuery = schoolId ? `?school=${schoolId}` : "";
  const [liveWeather, setLiveWeather] = useState(weather);
  // Address badla (Settings) → weather turant naye sheher ka (cache bhi alag)
  const addressKey = (school.address ?? "").trim();
  useEffect(() => setLiveWeather(weather), [weather]);
  useEffect(() => {
    let cancelled = false;
    async function refreshWeather() {
      try {
        const addressParam = `${schoolQuery ? "&" : "?"}addr=${encodeURIComponent(addressKey)}`;
        const response = await fetch(`/api/tv/weather${schoolQuery}${addressParam}`, { cache: "no-store" });
        const data = await response.json();
        if (!cancelled && data?.weather) setLiveWeather(data.weather as WeatherData);
      } catch {
        // Keep the latest successful reading visible if the weather service is temporarily unavailable.
      }
    }
    void refreshWeather();
    const timer = setInterval(() => void refreshWeather(), 10 * 60_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [schoolQuery, addressKey]);
  const [uploadedGallery, setUploadedGallery] = useState<GalleryPhoto[]>([]);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [upcomingIndex, setUpcomingIndex] = useState(0);
  const [worldTicker, setWorldTicker] = useState<TickerItem[]>([]);
  // 📺 Fullscreen mode: abhi kaunsa box (har N second mein agla, loop)
  const [boxIndex, setBoxIndex] = useState(0);
  const fullscreenMode = school.display_mode === "fullscreen";
  const fullscreenSeconds = Math.min(60, Math.max(3, Number(school.fullscreen_seconds) || 5));
  const nextBox = useCallback(() => setBoxIndex((current) => current + 1), []);
  const [schoolNews, setSchoolNews] = useState<SchoolNewsItem[]>([]);
  const [schoolNewsLoaded, setSchoolNewsLoaded] = useState(false);
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = createClient();
    let cancelled = false;
    async function loadSchoolNews() {
      const { data } = await supabase
        .from("school_news")
        .select("id, title, summary, category")
        .eq("is_active", true)
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
        .match(schoolId ? { school_id: schoolId } : {})
        .order("created_at", { ascending: false })
        .limit(15)
        .returns<SchoolNewsItem[]>();
      if (!cancelled) {
        if (data) setSchoolNews(data);
        setSchoolNewsLoaded(true);
      }
    }
    void loadSchoolNews();
    const channel = supabase
      .channel("school-news-display")
      .on("postgres_changes", { event: "*", schema: "public", table: "school_news" }, () => void loadSchoolNews())
      .subscribe();
    const timer = setInterval(() => void loadSchoolNews(), 60_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [schoolId]);
  // 🌍 World News ticker — sirf admin ki likhi news (Admin Panel → World News), bahar ki API nahi
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = createClient();
    let cancelled = false;
    const loadWorldTicker = async () => {
      const { data, error } = await supabase
        .from("world_news")
        .select("title, source")
        .eq("is_active", true)
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
        .match(schoolId ? { school_id: schoolId } : {})
        .order("created_at", { ascending: false })
        .limit(30)
        .returns<TickerItem[]>();
      if (!cancelled && !error && data) setWorldTicker(data);
    };
    void loadWorldTicker();
    const channel = supabase
      .channel("world-news-display")
      .on("postgres_changes", { event: "*", schema: "public", table: "world_news" }, () => void loadWorldTicker())
      .subscribe();
    const timer = setInterval(loadWorldTicker, 60_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [schoolId]);
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = createClient();
    let cancelled = false;
    async function loadGallery() {
      const { data } = await supabase
        .from("school_gallery")
        .select("id, title, media_url")
        .match(schoolId ? { school_id: schoolId } : {})
        .order("created_at", { ascending: false })
        .limit(20)
        .returns<GalleryPhoto[]>();
      if (!cancelled && data) setUploadedGallery(data);
    }
    loadGallery();
    const channel = supabase
      .channel("school-gallery-display")
      .on("postgres_changes", { event: "*", schema: "public", table: "school_gallery" }, () => loadGallery())
      .subscribe();
    const timer = setInterval(loadGallery, 60_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [schoolId]);
  const legacyGallery = notices
    .filter((n) => n.mediaKind === "image" && n.mediaUrl)
    .map((n) => ({ id: n.id, title: n.title, media_url: n.mediaUrl! }));
  const gallery = (uploadedGallery.length ? uploadedGallery : legacyGallery).slice(0, 20);
  const activeGalleryIndex = gallery.length ? galleryIndex % gallery.length : 0;
  const featured = gallery[activeGalleryIndex];
  // 🎬 Photo 8 second dikhe; video poora chale, khatam hote hi agla item (atak jaye to 3 min baad)
  const featuredIsVideo = featured ? isVideoPath(featured.media_url) : false;
  const galleryCount = gallery.length;
  const nextGalleryItem = useCallback(() => {
    if (galleryCount > 1) setGalleryIndex((current) => (current + 1) % galleryCount);
  }, [galleryCount]);
  useEffect(() => {
    if (galleryCount < 2) return;
    const timer = setTimeout(nextGalleryItem, featuredIsVideo ? 180_000 : 8_000);
    return () => clearTimeout(timer);
  }, [galleryCount, featured?.id, featuredIsVideo, nextGalleryItem]);

  // 📺 Fullscreen loop: har N second agla box. Gallery pe video chal raha ho (aur setting on ho)
  // to video khatam hone tak ruko (atak jaye to 15 min baad aage).
  const waitForVideo = school.fullscreen_wait_video !== false;
  const galleryBoxActive = fullscreenMode && ((boxIndex % 4) + 4) % 4 === 2; // 2 = Photo Gallery (boxes ki order)
  const holdForVideo = galleryBoxActive && featuredIsVideo && waitForVideo;
  useEffect(() => {
    if (!fullscreenMode) return;
    const timer = setTimeout(nextBox, holdForVideo ? 15 * 60_000 : fullscreenSeconds * 1000);
    return () => clearTimeout(timer);
  }, [fullscreenMode, fullscreenSeconds, boxIndex, holdForVideo, nextBox]);
  const onGalleryVideoDone = useCallback(() => {
    nextGalleryItem();
    if (holdForVideo) nextBox();
  }, [nextGalleryItem, holdForVideo, nextBox]);
  const today = todayYmd(now ?? new Date());
  const activeUpcomingNotices = notices
    .filter((n) => {
      if (n.date && n.date < today) return false;
      if (n.endAt && new Date(n.endAt).getTime() <= (now ?? new Date()).getTime()) return false;
      return true;
    })
    .sort((a, b) => (a.date ?? "9999-12-31").localeCompare(b.date ?? "9999-12-31"));
  const upcomingNotice = activeUpcomingNotices.length
    ? activeUpcomingNotices[upcomingIndex % activeUpcomingNotices.length]
    : undefined;
  useEffect(() => {
    setUpcomingIndex((index) => activeUpcomingNotices.length ? index % activeUpcomingNotices.length : 0);
  }, [activeUpcomingNotices.length]);
  useEffect(() => {
    if (activeUpcomingNotices.length < 2) return;
    const timer = setInterval(() => {
      setUpcomingIndex((current) => (current + 1) % activeUpcomingNotices.length);
    }, 5_000);
    return () => clearInterval(timer);
  }, [activeUpcomingNotices.length]);
  const comingUp = calendar[0];
  // School News box: 3-3 news ghumti rahein (20 sec)
  const [newsStart, setNewsStart] = useState(0);
  const schoolNewsCount = schoolNews.length;
  useEffect(() => {
    if (schoolNewsCount < 4) return;
    const timer = setInterval(() => setNewsStart((current) => (current + 1) % schoolNewsCount), 20_000);
    return () => clearInterval(timer);
  }, [schoolNewsCount]);
  const visibleSchoolNews = Array.from({ length: Math.min(3, schoolNews.length) }, (_, i) => schoolNews[(newsStart + i) % schoolNews.length]);
  const headerWeather = liveWeather ?? weather;
  const weatherLabel = headerWeather ? weatherInfo(headerWeather.code, isDaytime(headerWeather, now ?? new Date())) : null;
  // Admin ki World News; koi na ho to school ka ticker message / welcome
  const tickerItems = worldTicker.map((item) => (item.source?.trim() ? `${item.source.trim()}: ${item.title}` : item.title));
  const tickerText = tickerItems.length
    ? tickerItems.join("     •     ")
    : school.ticker_message?.trim() || `Welcome to ${school.school_name}`;
  const displayDate = now?.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  // Naam ke neeche: school ka address (Settings se), na ho to tagline
  const brandLocation = school.address?.trim() || school.tagline?.trim() || "";

  const wordBox = (
    <article className="flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-[1.25vw] bg-white shadow-[0_0.4vh_1vw_#20304a24]">
      <h2 className="flex h-[8.5vh] shrink-0 items-center gap-[0.6vw] rounded-t-[1.25vw] bg-gradient-to-r from-[#f48317] to-[#e96a12] whitespace-nowrap px-[0.9vw] text-[1.65vw] font-black uppercase tracking-[-0.01em] text-white"><img src="/icons/word-of-day.png" alt="" aria-hidden="true" className="h-[2.65vw] w-[2.65vw] shrink-0 object-contain" /> Word of the Day</h2>
      <div className="relative flex flex-1 flex-col justify-center overflow-hidden px-[2.4vw] py-[1.5vh]">
        <span className="absolute -right-[2vw] top-0 h-[10vh] w-[10vw] rounded-bl-full bg-[#d9edbc]" />
        {/* Shabd jitna lamba, font utna chhota — box mein poora aaye (max 3vw) */}
        <h3 className="relative truncate font-black italic leading-none" style={{ fontSize: `min(3vw, ${(26 / Math.max(word.word.length, 1)).toFixed(2)}vw)` }}>{word.word}</h3>
        <p className="mt-[0.6vh] text-[1.75vw] font-bold italic">({word.part})</p><div className="my-[1.1vh] h-px w-[70%] bg-[#e8a34b]" />
        <p className="line-clamp-3 text-[1.65vw] font-bold leading-[1.2]">{word.meaning}</p>
      </div>
    </article>
  );
  const upcomingBox = (
    <article className="flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-[1.25vw] bg-white shadow-[0_0.4vh_1vw_#20304a24]">
      <h2 className="flex h-[8.5vh] shrink-0 items-center gap-[0.6vw] rounded-t-[1.25vw] bg-[#0870ae] whitespace-nowrap px-[0.9vw] text-[1.65vw] font-black uppercase tracking-[-0.01em] text-white"><img src="/icons/upcoming-event.png" alt="" aria-hidden="true" className="h-[2.65vw] w-[2.65vw] shrink-0 object-contain" /> Upcoming Event</h2>
      <div className="relative flex flex-1 items-center gap-[1vw] px-[1.2vw] py-[1vh]">
        <span className="shrink-0 text-[3.2vw]">{upcomingNotice ? (categoryThemes[upcomingNotice.category]?.icon ?? "📢") : comingUp?.kind === "exam" ? "📝" : comingUp?.kind === "holiday" ? "🎉" : "🎨"}</span>
        <div className="h-[12vh] w-px bg-slate-300" />
        <div className="min-w-0">
          <h3 className="line-clamp-3 pt-[0.25vh] text-[1.6vw] font-black leading-[1.2]">{upcomingNotice?.title ?? comingUp?.title ?? "No upcoming events"}</h3>
          {upcomingNotice?.subtitle && <p className="mt-[0.35vh] line-clamp-2 text-[1.25vw] font-semibold leading-tight">{upcomingNotice.subtitle}</p>}
          {upcomingNotice?.date && <p className="mt-[0.55vh] inline-block whitespace-nowrap rounded-full bg-[#ef7419] px-[0.85vw] py-[0.3vh] text-[1.3vw] font-black text-white">Event: {new Date(`${upcomingNotice.date}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</p>}
          {upcomingNotice?.venue && <p className="mt-[0.25vh] truncate text-[1.15vw] font-bold">📍 {upcomingNotice.venue}</p>}
          {upcomingNotice && <p className="mt-[0.25vh] text-[1.1vw] font-bold text-slate-600">Expires: {upcomingNotice.endAt ? new Date(upcomingNotice.endAt).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "Not set"}</p>}
          {!upcomingNotice && comingUp && <><p className="mt-[1vh] inline-block rounded-full bg-[#ef7419] px-[1.2vw] py-[0.55vh] text-[1.8vw] font-black text-white">{new Date(`${comingUp.start_date}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "long" })}</p><p className="mt-[0.5vh] text-[1.6vw] font-bold">{calendarLabel(comingUp, now)}</p></>}
        </div>
      </div>
    </article>
  );
  const galleryBox = (
    <article className="flex h-full min-h-0 flex-col overflow-hidden rounded-[1.25vw] bg-white shadow-[0_0.4vh_1vw_#20304a24]">
      <h2 className="flex h-[8.5vh] shrink-0 items-center justify-between rounded-t-[1.25vw] bg-gradient-to-r from-[#48933a] to-[#08764b] px-[1.5vw] text-[2.4vw] font-black uppercase text-white"><span className="flex items-center gap-[0.75vw]"><img src="/icons/photo-gallery.png" alt="" aria-hidden="true" className="h-[3.1vw] w-[3.1vw] shrink-0 object-contain" /> Photo Gallery</span><span className="flex items-center gap-[0.4vw]"><button type="button" aria-label="Previous gallery item" onClick={() => setGalleryIndex((i) => (i - 1 + gallery.length) % gallery.length)} disabled={gallery.length < 2} className="cursor-pointer disabled:opacity-40">‹</button><button type="button" aria-label="Next gallery item" onClick={() => setGalleryIndex((i) => (i + 1) % gallery.length)} disabled={gallery.length < 2} className="cursor-pointer disabled:opacity-40">›</button></span></h2>
      {/* Sirf ek badi photo (neeche ke thumbnails hata diye) + uska naam */}
      <div className="flex min-h-0 flex-1 flex-col gap-[0.6vh] p-[0.45vw]">
        {/* Main photo — alag box */}
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-[0.8vw] bg-[#f4f0e7]">
          {featured ? (
            featuredIsVideo ? (
              <video
                key={featured.id}
                src={featured.media_url}
                autoPlay
                muted
                playsInline
                loop={galleryCount < 2 && !holdForVideo}
                onEnded={onGalleryVideoDone}
                onError={onGalleryVideoDone}
                aria-label={featured.title}
                className="h-full w-full bg-black object-contain [animation:gallery-orbit-in_0.9s_cubic-bezier(0.2,0.75,0.25,1)_both]"
              />
            ) : (
              <img key={featured.id} src={featured.media_url} alt={featured.title} className="h-full w-full object-contain [animation:gallery-orbit-in_0.9s_cubic-bezier(0.2,0.75,0.25,1)_both]" />
            )
          ) : <div className="flex h-full items-center justify-center text-[8vw]">🏫</div>}
        </div>
        {/* Photo ka naam — photo ke neeche alag patti mein */}
        {featured?.title && (
          <div key={`${featured.id}-title`} className="flex shrink-0 items-center gap-[1vw] rounded-[0.8vw] bg-gradient-to-r from-[#48933a] to-[#08764b] px-[1.2vw] py-[1vh] text-white shadow-[0_0.3vh_0.8vw_#08764b40]">
            <span aria-hidden="true" className="h-[1.1vw] w-[1.1vw] shrink-0 rounded-full bg-[#f7b52c] ring-[0.3vw] ring-white/25" />
            <p className="min-w-0 flex-1 truncate text-center text-[1.95vw] font-extrabold capitalize leading-tight tracking-wide">
              {featured.title}
            </p>
            {/* Dot ke barabar khaali jagah — naam bilkul beech mein rahe */}
            <span aria-hidden="true" className="w-[1.1vw] shrink-0" />
          </div>
        )}
      </div>
    </article>
  );
  const newsBox = (
    <article className="flex h-full min-h-0 flex-col overflow-hidden rounded-[1.25vw] bg-white shadow-[0_0.4vh_1vw_#20304a24]">
      <h2 className="flex h-[8.5vh] shrink-0 items-center gap-[0.6vw] rounded-t-[1.25vw] bg-gradient-to-r from-[#0870ae] to-[#075b91] whitespace-nowrap px-[0.9vw] text-[1.65vw] font-black uppercase tracking-[-0.01em] text-white"><img src="/icons/school-news.png" alt="" aria-hidden="true" className="h-[2.65vw] w-[2.65vw] shrink-0 object-contain" /> School News</h2>
      <div className="flex min-h-0 flex-1 flex-col divide-y divide-slate-300 px-[1.3vw]">
        {visibleSchoolNews.map((item) => <div key={`${newsStart}-${item.id}`} className="flex min-h-0 flex-1 items-center gap-[0.8vw] border-b border-slate-300 py-[0.7vh] [animation:school-news-in_0.65s_ease-out_both]"><span className="text-[2.3vw] font-extrabold text-[#ed7b18]">›</span><div className="min-w-0"><p className="line-clamp-2 text-[1.65vw] font-black leading-[1.12]">{item.title}</p>{item.summary && <p className="mt-[0.5vh] line-clamp-2 text-[1.1vw] font-semibold leading-[1.2] text-slate-700">{item.summary}</p>}<p className="mt-[0.55vh] truncate text-[1.15vw] font-bold text-slate-600">{item.category}</p></div></div>)}
        {!schoolNews.length && <div className="flex flex-1 items-center justify-center px-4 text-center text-[1.75vw] font-semibold text-slate-500">{schoolNewsLoaded ? "No school news published yet" : "Loading school news…"}</div>}
      </div>
    </article>
  );

  // 📺 Screen mode (Admin Panel → Screen): saare box, ya ek-ek box fullscreen loop mein
  const fullscreen = fullscreenMode;
  // zoom = box kitna bada dikhe (scale) — chhota box + bada text
  // Order badli to upar galleryBoxActive (index 2) bhi badalna
  const boxes = [
    { key: "word", zoom: 2, el: wordBox },
    { key: "upcoming", zoom: 2, el: upcomingBox },
    { key: "gallery", zoom: 1, el: galleryBox },
    { key: "news", zoom: 1.6, el: newsBox },
  ];
  const activeBoxIndex = ((boxIndex % boxes.length) + boxes.length) % boxes.length;
  const activeBox = boxes[activeBoxIndex];

  return (
    <main className="flex h-screen w-screen flex-col overflow-hidden bg-[#fff8e9] p-[1.05vh_1.15vw] text-[#101638]">
      <header className="relative grid h-[14vh] w-full grid-cols-[1fr_1.5fr_1fr] items-center overflow-hidden rounded-[1.2vw] bg-[#fff8e9] px-[2.2vw] text-white shadow-md">
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1920 180" preserveAspectRatio="none">
          <defs>
            <linearGradient id="header-left-leaf" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#0862a8" /><stop offset="1" stopColor="#06467f" /></linearGradient>
            <linearGradient id="header-right-leaf" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#479b35" /><stop offset="1" stopColor="#116c33" /></linearGradient>
          </defs>
          <path d="M0 0h600c-42 40-62 86-133 120C352 174 170 151 0 101Z" fill="url(#header-left-leaf)" />
          <path d="M0 101C170 151 352 174 467 120C538 86 558 40 600 0" fill="none" stroke="#f49a23" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M1390 0h530v101c-106 68-269 74-406 28-76-26-105-77-124-129Z" fill="url(#header-right-leaf)" />
          <path d="M1390 0C1409 52 1438 103 1514 129C1651 175 1814 169 1920 101" fill="none" stroke="#f49a23" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {/* Date neele hisse ke upar rahe — neeche wali peeli/orange line se na takraye */}
        <div className="relative z-10 flex min-w-0 items-start gap-[0.9vw] self-start pt-[1.8vh]">
          <div className="min-w-0"><p className="whitespace-nowrap text-[2.3vw] font-black leading-none drop-shadow-sm">{displayDate ?? ""}</p></div>
        </div>
        <div className="relative z-10 flex min-w-0 items-center justify-center gap-[1.1vw] text-center text-[#101638]">
          <SchoolLogo url={school.logo_url} className="h-[12vh] w-[12vh] shrink-0 text-[8vh]" />
          <div className="min-w-0"><h1 className={`truncate whitespace-nowrap font-black uppercase leading-[1.03] ${school.school_name.length > 30 ? "text-[1.5vw]" : school.school_name.length > 20 ? "text-[1.9vw]" : "text-[2.5vw]"}`}>{school.school_name}</h1>
            <div className="mt-[0.5vh] flex items-center justify-center gap-[0.65vw] text-[1vw] font-bold tracking-[0.35em]"><span aria-hidden="true" className="h-[0.22vh] w-[4.5vw] shrink-0 rounded-full bg-[#5b8f3b]" /><p className="max-w-[24vw] truncate uppercase">{brandLocation}</p><span aria-hidden="true" className="h-[0.22vh] w-[4.5vw] shrink-0 rounded-full bg-[#5b8f3b]" /></div></div>
        </div>
        {/* Weather: text left, icon right — hare hisse ke upar, neeche wali orange line se door */}
        {/* Size = min(width, height) — chhoti height wali screen (browser tabs) pe bhi orange line se upar rahe */}
        <div className="relative z-10 flex min-w-0 items-start justify-end gap-[1vw] self-start pr-[0.6vw] pt-[1vh]">
          <div className="text-right"><p className="text-[length:min(2.9vw,5.1vh)] font-black leading-none">{headerWeather ? `${headerWeather.temp}°C` : "—"}</p><p className="mt-[0.4vh] max-w-[14vw] truncate text-[length:min(1.6vw,2.85vh)] font-extrabold leading-[1.1]">{headerWeather?.place?.split(",")[0] || "Weather"}</p></div>
          <span aria-label={weatherLabel?.label ?? "Weather"} className="text-[length:min(3.8vw,6.7vh)] leading-none">{weatherLabel?.icon ?? "☀️"}</span>
        </div>
      </header>

      {fullscreen ? (
        // 📺 Fullscreen: ek box poori jagah mein, har kuch second mein agla (loop)
        <section className="relative mt-[1.2vh] h-[75vh] min-h-0">
          {/* Box ko chhota layout karke scale se bada karo — poori jagah bhare, text bhi bada */}
          <div key={activeBox.key} className="absolute inset-0 [animation:school-news-in_0.65s_ease-out_both]">
            <div className="absolute left-0 top-0 origin-top-left" style={{ width: `${100 / activeBox.zoom}%`, height: `${100 / activeBox.zoom}%`, transform: `scale(${activeBox.zoom})` }}>
              {activeBox.el}
            </div>
          </div>
          <div className="pointer-events-none absolute inset-x-0 -bottom-[1.05vh] flex justify-center gap-[0.6vw]">
            {boxes.map((box, i) => <span key={box.key} className={`h-[0.8vh] rounded-full transition-all ${i === activeBoxIndex ? "w-[2.2vw] bg-[#ef7419]" : "w-[0.8vh] bg-slate-400/60"}`} />)}
          </div>
        </section>
      ) : (
        <section className="mt-[1.2vh] grid h-[75vh] grid-cols-[minmax(0,21fr)_minmax(0,58fr)_minmax(0,21fr)] gap-[0.65vw]">
          <div className="flex min-h-0 flex-col gap-[1.5vh]">
            {wordBox}
            {upcomingBox}
          </div>
          {galleryBox}
          {newsBox}
        </section>
      )}

      <footer className="mt-[1.2vh] flex h-[6.5vh] shrink-0 overflow-hidden rounded-[0.7vw] bg-[#075b91] text-white shadow-md">
        <span className="relative z-10 flex h-full shrink-0 items-center gap-[0.65vw] rounded-r-[0.6vw] bg-gradient-to-r from-[#f58a17] to-[#ed6c0d] px-[1.5vw] text-[1.9vw] font-black uppercase"><Glyph>◎</Glyph> World News</span>
        <div className="flex min-w-0 flex-1 items-center overflow-hidden px-[1vw]"><div className="animate-world-ticker whitespace-nowrap text-[1.6vw] font-bold" style={{ animationDuration: `${Math.max(75, tickerText.length * 0.12)}s` }}>{tickerText}<span aria-hidden className="px-[3vw]">•</span>{tickerText}</div></div>
      </footer>
    </main>
  );
}
