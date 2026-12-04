"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { sampleNotices } from "@/lib/sample-notices";
import { categoryThemes } from "@/lib/themes";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { sortForDisplay, toNotice, type NoticeRow } from "@/lib/notices";
import type { Notice } from "@/lib/types";
import { ThemeBackground } from "@/components/display/theme-background";
import { MediaImage } from "@/components/display/media-image";
import { PdfSlides, type PdfControls } from "@/components/display/pdf-slides";
import { MediaViewer, type ViewerMedia } from "@/components/media-viewer";
import { useSchoolSettings, useSchoolState } from "@/components/display/use-school";
import { SchoolLogo } from "@/components/display/school-logo";
import { ResultSlides } from "@/components/display/result-slides";
import { QrCard } from "@/components/display/qr-card";
import { resultPageUrl } from "@/lib/results";
import { EmergencyOverlay } from "@/components/display/emergency-overlay";
import { SchoolBoard } from "@/components/display/school-board";
import { calendarLabel, useScreenHeartbeat, useUpcomingCalendar } from "@/components/display/use-tv-data";
import { isSleepTime, TICKER_SECONDS } from "@/lib/school";
import { buildIdleSlides, IdleScreen, useIdleData } from "@/components/display/idle-screen";
import { isLayout, LAYOUTS, normalizeZones, ZONES, type LayoutKey, type ZoneKey } from "@/lib/layouts";
import { TvSchoolProvider, useResolveSchoolId, useTvSchoolId } from "@/components/display/tv-school";
import { useAutoUpdate } from "@/components/display/use-auto-update";

const SLIDE_SECONDS = 10; // Har notice kitni der dikhega
const REFRESH_SECONDS = 60; // Expire/scheduled notices ke liye har minute dobara check

// Database se live notices lao + koi bhi change hote hi turant update
// demo = true → /display?demo=1 pe saare themes ke sample notices
function useLiveNotices(demo: boolean): { notices: Notice[]; loading: boolean } {
  const useDemo = demo || !isSupabaseConfigured;
  const [notices, setNotices] = useState<Notice[]>(useDemo ? sortForDisplay(sampleNotices) : []);
  const [loading, setLoading] = useState(!useDemo);
  const schoolId = useTvSchoolId();

  useEffect(() => {
    if (useDemo) return;

    const supabase = createClient();
    let cancelled = false;

    async function load() {
      // Sirf isi school ke LIVE + abhi-valid notices (admin login ho tab bhi draft TV pe na aaye)
      const nowIso = new Date().toISOString();
      let query = supabase
        .from("notices")
        .select("*")
        .eq("status", "live")
        .lte("start_at", nowIso)
        .or(`end_at.is.null,end_at.gt.${nowIso}`);
      if (schoolId) query = query.eq("school_id", schoolId);
      const { data, error } = await query.returns<NoticeRow[]>();
      if (cancelled) return;
      if (!error && data) setNotices(sortForDisplay(data.map(toNotice)));
      setLoading(false); // Error aaye to purane notices dikhte rahenge
    }

    load();
    const channel = supabase
      .channel("notices-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "notices" }, () => load())
      .subscribe();
    const timer = setInterval(load, REFRESH_SECONDS * 1000);

    return () => {
      cancelled = true;
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [useDemo, schoolId]);

  return { notices, loading };
}

function formatDate(iso?: string) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// "2026-12-15" → local date (timezone ki wajah se ek din aage-peeche na ho)
function parseLocalDate(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function countdownLabel(ymd: string, now: Date | null) {
  if (!now) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((parseLocalDate(ymd).getTime() - today.getTime()) / 86_400_000);
  if (days < 0) return null;
  if (days === 0) return "Today!";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

export default function DisplayPage() {
  return (
    <Suspense>
      <SchoolScope />
    </Suspense>
  );
}

// 🏫 Pehle pata karo ye TV kis school ka hai, phir usi school ka data dikhao
function SchoolScope() {
  const params = useSearchParams();
  useAutoUpdate(); // naya website version → TV khud reload
  const { schoolId, ready, needsLogin, pairing } = useResolveSchoolId(params);
  if (!ready) return <main className="h-screen w-screen bg-black" />;
  if (needsLogin) return pairing ? <TvPairingCode code={pairing.code} /> : <TvLoginNeeded />;
  return (
    <TvSchoolProvider value={schoolId}>
      <DisplayRouter />
    </TvSchoolProvider>
  );
}

// 📺 TV pe 6 number ka code — admin apne PC se Admin Panel → Screen → Connect TV mein daale
function TvPairingCode({ code }: { code: string }) {
  return (
    <main className="flex h-screen w-screen flex-col items-center justify-center gap-[3.5vh] bg-[#0b1f3a] p-[4vw] text-center text-white">
      <div className="text-[min(4vw,7vh)] font-black"><span data-tv-logo>📺</span> Connect this TV to your school</div>
      <p className="max-w-[70vw] text-[min(1.9vw,3.4vh)] text-white/80">
        On your computer, open the <b className="text-white">Admin Panel</b> → <b className="text-white">📺 Screen</b> → <b className="text-white">Connect a TV</b>, and enter this code:
      </p>
      <div className="flex gap-[1.2vw]" aria-label={`Pairing code ${code}`}>
        {code.split("").map((digit, i) => (
          <span
            key={i}
            className={`flex h-[min(10vw,17vh)] w-[min(7.5vw,13vh)] items-center justify-center rounded-[1vw] bg-white font-mono text-[min(7vw,12vh)] font-black text-[#0b1f3a] shadow-lg ${i === 3 ? "ml-[2vw]" : ""}`}
          >
            {digit}
          </span>
        ))}
      </div>
      <p className="text-[min(1.5vw,2.7vh)] text-white/70">This screen will switch to your school&apos;s notice board by itself, within a few seconds.</p>
      <p className="text-[min(1.2vw,2.2vh)] text-white/45">
        The code changes every 30 minutes · or <a href="/teacher/login" className="underline">log in on this TV</a>
      </p>
    </main>
  );
}

// TV pe abhi koi school nahi — is TV/browser pe ek baar admin login karna hai
function TvLoginNeeded() {
  return (
    <main className="flex h-screen w-screen flex-col items-center justify-center gap-[3vh] bg-[#0b1f3a] p-[4vw] text-center text-white">
      <div data-tv-logo className="text-[8vh]">📺</div>
      <h1 className="text-[min(4vw,7vh)] font-black">Which school is this TV for?</h1>
      <p className="max-w-[60vw] text-[min(1.8vw,3.2vh)] text-white/80">
        Log in once on this TV with your school&apos;s admin email. After that this screen will always show your school — even after you log out.
      </p>
      <a href="/teacher/login" className="rounded-[1vw] bg-[#f48317] px-[3vw] py-[1.6vh] text-[min(2vw,3.6vh)] font-bold text-white">
        Log in on this TV
      </a>
      <p className="text-[min(1.3vw,2.4vh)] text-white/60">After logging in, open this page again: /display</p>
    </main>
  );
}

function screenIdFrom(params: URLSearchParams) {
  const v = params.get("screen");
  return v && /^[0-9a-f-]{36}$/i.test(v) ? v : null;
}

// 🖥️ Is TV ka layout: URL (?layout=split&zones=all,idle) ya Admin → Screens se
function useScreenLayout(screenId: string | null, params: URLSearchParams) {
  const urlLayout = params.get("layout");
  const urlZones = params.get("zones");
  const fromUrl = isLayout(urlLayout) ? { layout: urlLayout, zones: normalizeZones(urlLayout, urlZones?.split(",")) } : null;
  const [fromDb, setFromDb] = useState<{ layout: LayoutKey; zones: ZoneKey[] } | null>(null);
  const [ready, setReady] = useState(!screenId || Boolean(fromUrl));

  useEffect(() => {
    if (!screenId || fromUrl || !isSupabaseConfigured) return;
    const supabase = createClient();
    let cancelled = false;
    async function load() {
      const { data } = await supabase.from("screens").select("layout, zones").eq("id", screenId).maybeSingle();
      if (cancelled) return;
      const layout = isLayout(data?.layout) ? data.layout : "full";
      setFromDb({ layout, zones: normalizeZones(layout, data?.zones) });
      setReady(true);
    }
    load();
    const id = setInterval(load, 60_000); // admin ne layout badla → 1 minute mein TV pe
    return () => {
      cancelled = true;
      clearInterval(id);
    };
    // fromUrl har render naya object hai; sirf URL string se fark padta hai
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screenId, urlLayout]);

  return { config: fromUrl ?? fromDb ?? { layout: "full" as LayoutKey, zones: ["all" as ZoneKey] }, ready };
}

function DisplayRouter() {
  const params = useSearchParams();
  const embed = params.get("embed") === "1"; // split screen ka ek hissa (iframe)
  const screenId = screenIdFrom(params);
  const screenLayout = useScreenLayout(embed ? null : screenId, params);
  // Saada /display (bina screen link): Admin → Screens → 🪟 Split Screen wala saved layout
  const { school, loaded } = useSchoolState();
  const usesDefault = !embed && !screenId && !isLayout(params.get("layout"));
  const defaultLayout: LayoutKey = isLayout(school.default_layout) ? school.default_layout : "full";
  const config = usesDefault
    ? { layout: defaultLayout, zones: normalizeZones(defaultLayout, school.default_zones) }
    : screenLayout.config;
  const ready = usesDefault ? loaded : screenLayout.ready;

  if (!ready) return <main className="h-screen w-screen bg-black" />;

  if (!embed && config.layout !== "full") {
    return (
      <>
        <SplitDisplay screenId={screenId} layout={config.layout} zones={config.zones} />
        <EmergencyOverlay />
      </>
    );
  }
  return (
    <>
      <Display embed={embed} />
      {/* 🚨 Admin ka emergency alert sab kuch dhak leta hai (split mein bahar wala dikhata hai) */}
      {!embed && <EmergencyOverlay />}
    </>
  );
}

// 🖥️ Split screen: upar school + clock, beech mein zones (har ek chhota TV), neeche ticker
function SplitDisplay({ screenId, layout, zones }: { screenId: string | null; layout: LayoutKey; zones: ZoneKey[] }) {
  useScreenHeartbeat(screenId);
  const school = useSchoolSettings();
  const calendar = useUpcomingCalendar();
  const live = useLiveNotices(false);
  const schoolId = useTvSchoolId();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (now && isSleepTime(now, school.sleep_start, school.sleep_end)) {
    return (
      <main className="flex h-screen w-screen flex-col items-center justify-center gap-[2vh] bg-black text-white/80">
        <p className="font-mono text-[9vw] font-bold">{now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</p>
        <p className="text-[1.6vw] text-white/40">🌙 {school.school_name}</p>
      </main>
    );
  }

  const titles = live.notices
    .filter((n) => !screenId || !n.screenIds?.length || n.screenIds.includes(screenId))
    .map((n) => `${categoryThemes[n.category]?.icon ?? "📢"}  ${n.title}`);
  const src = (z: ZoneKey) =>
    `/display?embed=1${schoolId ? `&school=${schoolId}` : ""}${screenId ? `&screen=${screenId}` : ""}${ZONES[z].query ? `&${ZONES[z].query}` : ""}`;

  return (
    <main className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-white">
      <header className="flex h-[10vh] shrink-0 items-center justify-between bg-gradient-to-r from-slate-900 to-indigo-950 px-[2vw]">
        <div className="flex items-center gap-[1vw]">
          <SchoolLogo url={school.logo_url} className="h-[6vh] w-[6vh] text-[4vh]" />
          <div>
            <p className="text-[3.4vh] font-bold leading-tight">{school.school_name}</p>
            {school.tagline && <p className="text-[1.8vh] text-white/60">{school.tagline}</p>}
          </div>
        </div>
        <div className="text-right">
          <p className="font-mono text-[4vh] font-bold leading-tight">
            {now?.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </p>
          <p className="text-[1.8vh] text-white/60">{now && formatDate(now.toISOString())}</p>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 gap-[0.6vw] p-[0.6vw]" style={{ gridTemplateColumns: LAYOUTS[layout].cols }}>
        {zones.map((z, i) => (
          <iframe
            key={`${i}-${z}`}
            src={src(z)}
            title={ZONES[z].label}
            className="h-full w-full overflow-hidden rounded-[0.8vw] border-0 bg-black"
            scrolling="no"
          />
        ))}
      </div>

      <footer className="relative flex h-[7vh] shrink-0 items-center overflow-hidden bg-black/80">
        <span className="relative z-10 flex h-full shrink-0 items-center bg-yellow-400 px-[1.5vw] text-[2.6vh] font-bold text-black">
          LATEST
        </span>
        <div
          className="animate-ticker whitespace-nowrap text-[2.8vh]"
          style={{ animationDuration: `${TICKER_SECONDS[school.ticker_speed] ?? 40}s` }}
        >
          {[
            ...(school.ticker_message ? [`📢  ${school.ticker_message}`] : []),
            ...titles,
            ...calendar.slice(0, 2).map((c) => calendarLabel(c, now)),
          ].join("     •     ") || school.school_name}
        </div>
      </footer>
    </main>
  );
}

function Display({ embed }: { embed: boolean }) {
  const params = useSearchParams();
  const demo = params.get("demo") === "1";
  const only = params.get("only"); // e.g. ?demo=1&only=sports → sirf ek theme dekho
  // Split zone: ?cat=exam,result → sirf ye categories;  ?idle=weather → sirf idle slides
  const cats = params.get("cat")?.split(",").filter(Boolean) ?? null;
  const idleOnly = params.get("idle");
  // 🖥️ ?screen=<id> → ye TV kaun sa hai (Admin → Screens se link)
  const screenId = screenIdFrom(params);
  useScreenHeartbeat(embed ? null : screenId);

  const live = useLiveNotices(demo);
  const school = useSchoolSettings();
  const calendar = useUpcomingCalendar();
  const loading = live.loading;
  const notices = live.notices.filter(
    (n) =>
      (!demo || !only || n.category === only) &&
      (!cats || cats.includes(n.category)) &&
      // Kisi khaas TV ke liye bana notice sirf usi TV pe (plain /display pe sab dikhte hain)
      (!screenId || !n.screenIds?.length || n.screenIds.includes(screenId)),
  );
  const slideSeconds = school.slide_seconds || SLIDE_SECONDS;
  // 🌤️ Idle screen: thought / fact / weather / news (notice na ho tab, ya beech-beech mein)
  const idleData = useIdleData(school);
  const [tick, setTick] = useState(0);
  const [now, setNow] = useState<Date | null>(null);
  const next = useCallback(() => setTick((t) => t + 1), []);


  // ---- Haath se chalana: swipe / mouse drag / arrow buttons / keyboard ----
  const pdfRef = useRef<PdfControls>(null);
  const count = notices.length;

  // PDF khula ho to pehle uske pages badlo; PDF ke kinare pe pahunch ke notice badlo
  const goNext = useCallback(() => {
    if (pdfRef.current?.next()) return;
    setTick((t) => t + 1);
  }, []);
  const goPrev = useCallback(() => {
    if (pdfRef.current?.prev()) return;
    setTick((t) => t - 1);
  }, []);
  const goTo = useCallback(
    (i: number) => setTick((t) => t - (((t % count) + count) % count) + i),
    [count],
  );

  // Image/PDF popup (app ke andar hi) — khula ho to slideshow ruka rahe
  const [viewer, setViewer] = useState<ViewerMedia | null>(null);
  const closeViewer = useCallback(() => setViewer(null), []);
  const justSwiped = useRef(false);

  const drag = useRef<{ x: number; y: number } | null>(null);
  const [dragX, setDragX] = useState(0);
  const SWIPE_PX = 60;

  function onPointerDown(e: React.PointerEvent) {
    justSwiped.current = false;
    if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    drag.current = { x: e.clientX, y: e.clientY };
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    if (Math.abs(dx) > Math.abs(dy)) setDragX(dx);
  }
  function onPointerUp(e: React.PointerEvent) {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    drag.current = null;
    setDragX(0);
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy)) return;
    justSwiped.current = true; // is swipe ke baad aane wala click popup na khole
    if (dx < 0) goNext(); // left swipe → agla
    else goPrev(); // right swipe → pichhla
  }
  function onPointerCancel() {
    drag.current = null;
    setDragX(0);
  }

  // Keyboard / TV remote / presenter clicker
  useEffect(() => {
    if (viewer) return; // popup khula hai → keys popup ki hain
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight" || e.key === "PageDown") goNext();
      else if (e.key === "ArrowLeft" || e.key === "PageUp") goPrev();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goNext, goPrev, viewer]);

  // "Beech-beech mein" ON → har 3 notices ke baad ek idle slide (thought/weather/news)
  const IDLE_CYCLE = 4;
  const betweenOn =
    Boolean(school.idle_between_notices) && count > 0 && buildIdleSlides(idleData, false).length > 0;
  const cyclePos = ((tick % IDLE_CYCLE) + IDLE_CYCLE) % IDLE_CYCLE;
  const isIdleTick = betweenOn && cyclePos === IDLE_CYCLE - 1;
  const idleCount = betweenOn ? Math.floor((tick + 1) / IDLE_CYCLE) : 0;

  // Notice delete hone pe index range se bahar na jaye (pichhla swipe → tick negative ho sakta hai)
  const index = count ? (((tick - idleCount) % count) + count) % count : 0;
  const notice: Notice | undefined = notices[index];
  // PDF ya result: apne pages khud chalate hain, saare pages ke baad agla notice
  const isPdf =
    !isIdleTick && (Boolean(notice?.result) || (notice?.mediaKind === "pdf" && Boolean(notice.mediaUrl)));
  const noticeId = notice?.id;

  // Slideshow: normal notice SLIDE_SECONDS; PDF notice tab tak jab tak saare pages na dikh jayein
  useEffect(() => {
    if (!noticeId || isPdf || viewer) return;
    const id = setTimeout(next, slideSeconds * 1000);
    return () => clearTimeout(id);
  }, [tick, noticeId, isPdf, next, viewer, slideSeconds]);

  // Clock har second update
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Default TV display uses the school dashboard. Split-screen zones and
  // explicit demo/category previews continue to use their existing slides.
  if (!embed && !demo && !only && !idleOnly && !cats) {
    return <SchoolBoard school={school} notices={notices} calendar={calendar} weather={idleData.weather} now={now} loading={!idleData.newsLoaded} />;
  }

  // 🌙 Night mode: raat ko sirf clock (demo mein nahi)
  if (!demo && now && isSleepTime(now, school.sleep_start, school.sleep_end)) {
    return (
      <main className="flex h-screen w-screen flex-col items-center justify-center gap-[2vh] bg-black text-white/80">
        <p className="font-mono text-[9vw] font-bold tracking-tight">
          {now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
        </p>
        <p className="text-[2vw] text-white/50">{formatDate(now.toISOString())}</p>
        <p className="mt-[4vh] text-[1.6vw] text-white/40">🌙 {school.school_name}</p>
      </main>
    );
  }

  // 🌤️ Split zone "sirf weather / thought / news" — ya koi notice nahi → idle slides ghoomti hain
  if (idleOnly || !notice) {
    return (
      <IdleScreen
        school={school}
        data={idleData}
        calendar={calendar}
        now={now}
        loading={loading}
        seconds={slideSeconds}
        only={idleOnly ?? undefined}
        chrome={!embed}
      />
    );
  }

  // Notices ke beech ek idle slide
  if (isIdleTick) {
    return (
      <IdleScreen
        school={school}
        data={idleData}
        calendar={calendar}
        now={now}
        loading={false}
        seconds={slideSeconds}
        fixedIndex={idleCount - 1}
        chrome={!embed}
      />
    );
  }

  const theme = categoryThemes[notice.category] ?? categoryThemes.general;
  const eventDate = notice.date ? parseLocalDate(notice.date) : null;
  const countdown = notice.date ? countdownLabel(notice.date, now) : null;
  // Right side mein kya: Google result > image/PDF > icon+calendar
  const media: "result" | "image" | "pdf" | undefined = notice.result
    ? "result"
    : notice.mediaUrl
      ? notice.mediaKind
      : undefined;
  const slideKey = `${notice.id}-${tick}`; // ek hi notice ho tab bhi animation dobara chale

  // Image/PDF pe tap/click → popup (swipe khatam hone wala click ignore)
  function openMedia() {
    if (justSwiped.current || !notice?.mediaUrl || !notice.mediaKind) return;
    setViewer({ kind: notice.mediaKind, url: notice.mediaUrl, title: notice.title });
  }
  function onMediaKey(e: React.KeyboardEvent) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openMedia();
    }
  }

  return (
    <>
    {viewer && <MediaViewer media={viewer} onClose={closeViewer} />}
    <main
      className="group relative h-screen w-screen overflow-hidden bg-black text-white select-none touch-pan-y cursor-grab active:cursor-grabbing"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerLeave={onPointerCancel}
    >
      {/* Theme ke hisaab se animated background (key → har notice pe naya) */}
      <ThemeBackground key={`bg-${slideKey}`} theme={theme} seed={notice.id} />

      {/* Header: school name + clock (split zone mein bahar wala header hai, yahan nahi) */}
      <header
        className={`relative z-10 flex items-center justify-between px-[3vw] py-[2vh] bg-black/25 backdrop-blur-md border-b border-white/10 ${embed ? "hidden" : ""}`}
      >
        <div className="flex items-center gap-[1vw]">
          <SchoolLogo url={school.logo_url} className="h-[3.6vw] w-[3.6vw] text-[3vw]" />
          <div className="min-w-0">
            <p className="max-w-[55vw] truncate text-[2vw] font-bold leading-tight">{school.school_name}</p>
            {school.tagline && <p className="text-[1vw] text-white/70">{school.tagline}</p>}
          </div>
        </div>
        <div className="text-right">
          <p className="text-[2.5vw] font-mono font-bold">
            {now?.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </p>
          <p className="text-[1vw] text-white/70">{now && formatDate(now.toISOString())}</p>
        </div>
      </header>

      {/* Main notice (key badalne se har naye notice pe animation chalega) */}
      <section
        key={`content-${slideKey}`}
        style={{
          // Ungli/mouse ke saath halka sa khiske — swipe ka feel
          transform: dragX ? `translateX(${dragX * 0.35}px)` : undefined,
          opacity: dragX ? Math.max(0.5, 1 - Math.abs(dragX) / 900) : undefined,
          transition: dragX ? "none" : "transform 0.25s ease-out, opacity 0.25s ease-out",
        }}
        className={`relative z-10 grid gap-[4vw] px-[6vw] [text-shadow:0_0.3vw_1.5vw_rgba(0,0,0,0.45)] ${
          media === "result"
            ? "grid-cols-[1fr_52vw] pt-[3vh]"
            : media === "image"
            ? "grid-cols-[1fr_44vw] pt-[4vh]"
            : media === "pdf"
              ? "grid-cols-[1fr_42vw] pt-[3vh]"
              : "grid-cols-[1fr_28vw] pt-[6vh]"
        }`}
      >
        {/* Left: text */}
        <div className="animate-notice-in min-w-0">
          <div className="flex items-center gap-[1vw]">
            <span className={`rounded-full px-[1.5vw] py-[0.6vh] text-[1.4vw] font-bold uppercase tracking-wider shadow-lg [text-shadow:none] ${theme.accent}`}>
              {theme.icon} {theme.label}
            </span>
            {notice.pinned && (
              <span className="rounded-full bg-amber-400 px-[1.2vw] py-[0.6vh] text-[1.2vw] font-bold text-amber-950 shadow-lg [text-shadow:none]">
                📌 PINNED
              </span>
            )}
            {notice.priority === "high" && (
              <span className="rounded-full bg-red-500 px-[1.2vw] py-[0.6vh] text-[1.2vw] font-bold animate-pulse shadow-lg">
                IMPORTANT
              </span>
            )}
          </div>

          <h1
            className={`mt-[4vh] font-black leading-[1.02] tracking-tight ${media ? "text-[3.8vw]" : "text-[5.2vw]"}`}
          >
            {notice.title}
          </h1>

          {notice.subtitle && (
            <p className={`mt-[3vh] text-white/90 font-medium ${media ? "text-[1.8vw]" : "text-[2.2vw]"}`}>
              {notice.subtitle}
            </p>
          )}

          <div className="mt-[4vh] flex flex-wrap gap-[1vw]">
            {/* Image/PDF ho to calendar right side mein jagah nahi — date yahan chip mein */}
            {media && eventDate && (
              <div className="inline-flex items-center gap-[0.8vw] rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 px-[2vw] py-[1.4vh] text-[1.6vw]">
                📅 {formatDate(notice.date)}
              </div>
            )}
            {media && countdown && (
              <div className="inline-flex items-center rounded-2xl bg-white/25 backdrop-blur-md border border-white/30 px-[2vw] py-[1.4vh] text-[1.6vw] font-bold">
                ⏳ {countdown}
              </div>
            )}
            {notice.venue && (
              <div className="inline-flex items-center gap-[0.8vw] rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 px-[2vw] py-[1.4vh] text-[1.6vw]">
                📍 {notice.venue}
              </div>
            )}
          </div>

          {notice.highlights && (
            <ul className="mt-[4vh] flex flex-wrap gap-[1.2vw] text-[1.6vw]">
              {notice.highlights.map((h, i) => (
                <li
                  key={h}
                  className="animate-notice-in rounded-xl bg-black/20 backdrop-blur-md border border-white/25 px-[1.5vw] py-[1vh]"
                  style={{ animationDelay: `${0.3 + i * 0.12}s` }}
                >
                  ✦ {h}
                </li>
              ))}
            </ul>
          )}

          {/* Result: student phone se scan karke apna poora result dekhe */}
          {media === "result" && (
            <div className="mt-[4vh] animate-notice-in [animation-delay:0.3s]">
              <QrCard
                url={resultPageUrl(notice.id, typeof window === "undefined" ? undefined : window.location.origin)}
                label="Search by your roll number"
              />
            </div>
          )}
        </div>

        {/* Right: result table / image / PDF pages / ya bada glowing icon + calendar */}
        {media === "result" && (
          <div className="animate-notice-in [animation-delay:0.2s]">
            <ResultSlides key={slideKey} ref={pdfRef} result={notice.result!} onDone={next} paused={Boolean(viewer)} />
          </div>
        )}
        {(media === "image" || media === "pdf") && (
          <div
            role="button"
            tabIndex={0}
            aria-label={`Open ${media === "pdf" ? "PDF" : "image"} in full screen`}
            onClick={openMedia}
            onKeyDown={onMediaKey}
            className="relative animate-notice-in cursor-zoom-in rounded-[1.5vw] outline-none focus-visible:ring-4 focus-visible:ring-white/70 [animation-delay:0.2s]"
          >
            {media === "image" ? (
              <MediaImage src={notice.mediaUrl!} />
            ) : (
              <PdfSlides key={slideKey} ref={pdfRef} url={notice.mediaUrl!} onDone={next} paused={Boolean(viewer)} />
            )}
          </div>
        )}
        {!media && (
        <div className="animate-notice-in flex flex-col items-center gap-[4vh] pt-[2vh] [animation-delay:0.2s]">
          <div className="relative flex h-[16vw] w-[16vw] items-center justify-center">
            <span className="absolute inset-0 rounded-full bg-white/25 animate-pulse-ring" />
            <span className="absolute inset-0 rounded-full bg-white/15 animate-pulse-ring [animation-delay:1.2s]" />
            <span className="relative flex h-full w-full items-center justify-center rounded-full bg-white/15 backdrop-blur-md border border-white/30 text-[8vw] shadow-2xl">
              {theme.icon}
            </span>
          </div>

          {eventDate && (
            <div className="w-[15vw] overflow-hidden rounded-[1.5vw] bg-white text-center shadow-2xl [text-shadow:none]">
              <div className={`py-[0.8vh] text-[1.3vw] font-bold uppercase tracking-widest ${theme.accent}`}>
                {eventDate.toLocaleDateString("en-IN", { month: "long" })}
              </div>
              <div className="text-[6vw] font-black leading-none text-slate-900 pt-[1vh]">{eventDate.getDate()}</div>
              <div className="pb-[1.2vh] text-[1.2vw] font-medium text-slate-500">
                {eventDate.toLocaleDateString("en-IN", { weekday: "long", year: "numeric" })}
              </div>
            </div>
          )}

          {countdown && (
            <div className="rounded-full bg-white/20 backdrop-blur-md border border-white/30 px-[2vw] py-[1vh] text-[1.8vw] font-bold">
              ⏳ {countdown}
            </div>
          )}
        </div>
        )}
      </section>

      {/* Slide dots + timer bar */}
      <div className="absolute z-10 bottom-[9vh] left-[6vw] right-[6vw] flex items-center gap-[1vw]">
        {notices.map((n, i) => (
          <button
            key={n.id}
            type="button"
            aria-label={`Show notice ${i + 1}: ${n.title}`}
            onClick={() => goTo(i)}
            className="flex h-[3vh] cursor-pointer items-center"
          >
            <span
              className={`block h-[0.8vh] rounded-full transition-all ${i === index ? "w-[4vw] bg-white" : "w-[1vw] bg-white/40 hover:bg-white/70"}`}
            />
          </button>
        ))}
        <span className="ml-auto text-[1.1vw] text-white/60">
          {index + 1} / {notices.length}
        </span>
      </div>
      {/* PDF ka apna page-progress hai, isliye ye bar sirf normal notice pe */}
      {!isPdf && (
        <div className="absolute z-10 bottom-[7vh] left-0 h-[0.5vh] bg-white/20 w-full">
          <div key={slideKey} className="h-full bg-white" style={{ animation: `progress ${slideSeconds}s linear` }} />
        </div>
      )}

      {/* ‹ › buttons — mouse le jaane pe dikhte hain */}
      {count > 1 || isPdf ? (
        <>
          <button
            type="button"
            aria-label="Previous"
            onClick={goPrev}
            className="absolute left-[1.5vw] top-1/2 z-20 flex h-[6vw] w-[6vw] max-h-24 max-w-24 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/30 text-[3vw] text-white opacity-0 backdrop-blur-md transition-opacity hover:bg-black/50 focus-visible:opacity-100 group-hover:opacity-100"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Next"
            onClick={goNext}
            className="absolute right-[1.5vw] top-1/2 z-20 flex h-[6vw] w-[6vw] max-h-24 max-w-24 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/30 text-[3vw] text-white opacity-0 backdrop-blur-md transition-opacity hover:bg-black/50 focus-visible:opacity-100 group-hover:opacity-100"
          >
            ›
          </button>
        </>
      ) : null}

      {/* Bottom ticker: saare notices ke titles (split zone mein bahar wala ticker hai) */}
      <footer
        className={`absolute z-10 bottom-0 left-0 right-0 h-[7vh] bg-black/60 backdrop-blur-md flex items-center overflow-hidden ${embed ? "hidden" : ""}`}
      >
        <span className="relative z-10 shrink-0 h-full flex items-center bg-yellow-400 px-[1.5vw] text-[1.5vw] font-bold text-black">
          LATEST
        </span>
        <div
          className="whitespace-nowrap animate-ticker text-[1.6vw]"
          style={{ animationDuration: `${TICKER_SECONDS[school.ticker_speed] ?? 40}s` }}
        >
          {[
            ...(school.ticker_message ? [`📢  ${school.ticker_message}`] : []),
            ...notices.map((n) => `${categoryThemes[n.category].icon}  ${n.title}`),
            // 📅 Agli chhutti / exam / event (calendar se)
            ...calendar.slice(0, 2).map((c) => calendarLabel(c, now)),
          ].join("     •     ")}
        </div>
      </footer>
    </main>
    </>
  );
}
