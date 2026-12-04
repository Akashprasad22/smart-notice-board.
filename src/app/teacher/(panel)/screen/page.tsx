import Link from "next/link";
import { requireAdmin } from "@/lib/server/teacher";
import { MigrationNeeded, PageTitle } from "../admin-ui";
import { ScreenModePicker } from "./screen-mode-picker";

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

  return (
    <main className="mx-auto max-w-4xl space-y-5 p-6">
      <PageTitle icon="📺" title="Screen" sub="Choose how your TV display shows its boxes." />
      {!ready && <MigrationNeeded n="018_display_mode.sql" />}
      {ready && !waitReady && <MigrationNeeded n="019_fullscreen_wait_video.sql" />}
      <ScreenModePicker schoolId={schoolId} initialMode={mode} initialSeconds={seconds} initialWaitVideo={waitVideo} waitReady={waitReady} disabled={!ready} />
      <p className="text-sm text-slate-500">
        📺 Your TV link:{" "}
        <a href="/display" target="_blank" className="font-mono text-indigo-600 hover:underline">/display</a>
        {" (same link for every school — the TV shows the school of the admin logged in on it)"}
        {" · "}
        <Link href="/teacher/screens" className="text-indigo-600 hover:underline">Advanced: register TVs &amp; split layouts</Link>
      </p>
    </main>
  );
}
