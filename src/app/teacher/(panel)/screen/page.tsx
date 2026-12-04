import Link from "next/link";
import { requireAdmin } from "@/lib/server/teacher";
import { MigrationNeeded, PageTitle } from "../admin-ui";
import { ScreenModePicker } from "./screen-mode-picker";
import { TvConnect, type TvDevice } from "./tv-connect";

// 📺 Screen — TV pe saare box ek saath, ya ek-ek box fullscreen (loop mein)
export default async function ScreenPage() {
  const { supabase, schoolId } = await requireAdmin();
  const { data: settings } = await supabase.from("school_settings").select("*").eq("school_id", schoolId).maybeSingle();
  const ready = Boolean(settings && "display_mode" in settings);
  const mode = settings?.display_mode === "fullscreen" ? "fullscreen" : "board";
  const seconds = Number(settings?.fullscreen_seconds) || 5;
  // migration 019 — na chala ho to checkbox dikhe par save na ho
  const waitReady = Boolean(settings && "fullscreen_wait_video" in settings);
  const waitVideo = settings?.fullscreen_wait_video !== false;
  // migration 020 — TV pairing code
  const { data: tvs, error: tvError } = await supabase
    .from("tv_devices")
    .select("device_id, name, paired_at, last_seen_at")
    .eq("school_id", schoolId)
    .order("paired_at", { ascending: true });
  const tvReady = !tvError;

  return (
    <main className="mx-auto max-w-4xl space-y-5 p-6">
      <PageTitle icon="📺" title="Screen" sub="Choose how your TV display shows its boxes." />
      {!ready && <MigrationNeeded n="018_display_mode.sql" />}
      {ready && !waitReady && <MigrationNeeded n="019_fullscreen_wait_video.sql" />}
      {!tvReady && <MigrationNeeded n="020_tv_pairing.sql" />}
      <TvConnect devices={(tvs ?? []) as TvDevice[]} ready={tvReady} />
      <ScreenModePicker schoolId={schoolId} initialMode={mode} initialSeconds={seconds} initialWaitVideo={waitVideo} waitReady={waitReady} disabled={!ready} />
      <p className="text-sm text-slate-500">
        📺 Your TV link:{" "}
        <a href="/display" target="_blank" className="font-mono text-indigo-600 hover:underline">/display</a>
        {" (same link for every school — connect it with the code above)"}
        {" · "}
        <Link href="/teacher/screens" className="text-indigo-600 hover:underline">Advanced: register TVs &amp; split layouts</Link>
      </p>
    </main>
  );
}
