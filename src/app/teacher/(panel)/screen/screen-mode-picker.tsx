"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { FULLSCREEN_SECONDS_OPTIONS, type DisplayMode } from "@/lib/school";
import { btnPrimary, card } from "../admin-ui";

// Chhota TV preview — saare box ek saath
function BoardPreview() {
  return (
    <div className="flex aspect-video w-full flex-col gap-1 rounded-lg bg-[#fff8e9] p-1.5">
      <div className="h-[16%] rounded bg-gradient-to-r from-[#0862a8] via-white to-[#479b35]" />
      <div className="grid flex-1 grid-cols-[24fr_51fr_25fr] gap-1">
        <div className="flex flex-col gap-1">
          <div className="flex-1 rounded bg-[#f48317]/80" />
          <div className="flex-1 rounded bg-[#0870ae]/80" />
        </div>
        <div className="rounded bg-[#48933a]/80" />
        <div className="rounded bg-[#075b91]/80" />
      </div>
      <div className="h-[9%] rounded bg-[#075b91]" />
    </div>
  );
}

// Chhota TV preview — ek bada box, neeche dots (loop)
function FullscreenPreview() {
  return (
    <div className="flex aspect-video w-full flex-col gap-1 rounded-lg bg-[#fff8e9] p-1.5">
      <div className="h-[16%] rounded bg-gradient-to-r from-[#0862a8] via-white to-[#479b35]" />
      <div className="relative flex-1 rounded bg-[#48933a]/80">
        <div className="absolute inset-x-0 bottom-1 flex justify-center gap-1">
          {["bg-white", "bg-white/50", "bg-white/50", "bg-white/50"].map((c, i) => <span key={i} className={`h-1.5 w-1.5 rounded-full ${c}`} />)}
        </div>
      </div>
      <div className="h-[9%] rounded bg-[#075b91]" />
    </div>
  );
}

const OPTIONS: { mode: DisplayMode; title: string; sub: string; Preview: () => React.ReactElement }[] = [
  { mode: "board", title: "All boxes", sub: "Word of the Day, Upcoming Event, Photo Gallery and School News together — as the TV shows now.", Preview: BoardPreview },
  { mode: "fullscreen", title: "Fullscreen (one box at a time)", sub: "Each box fills the screen by itself, then the next one comes — in a loop.", Preview: FullscreenPreview },
];

export function ScreenModePicker({ schoolId, initialMode, initialSeconds, initialWaitVideo, waitReady, disabled }: {
  schoolId: string; initialMode: DisplayMode; initialSeconds: number; initialWaitVideo: boolean; waitReady: boolean; disabled: boolean;
}) {
  const [mode, setMode] = useState<DisplayMode>(initialMode);
  const [seconds, setSeconds] = useState(initialSeconds);
  const [waitVideo, setWaitVideo] = useState(initialWaitVideo);
  const [saved, setSaved] = useState({ mode: initialMode, seconds: initialSeconds, waitVideo: initialWaitVideo });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const changed = mode !== saved.mode || seconds !== saved.seconds || waitVideo !== saved.waitVideo;

  async function save() {
    setBusy(true);
    setError("");
    setMessage("");
    const { error: updateError } = await createClient()
      .from("school_settings")
      .update({ display_mode: mode, fullscreen_seconds: seconds, ...(waitReady ? { fullscreen_wait_video: waitVideo } : {}) })
      .eq("school_id", schoolId);
    setBusy(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setSaved({ mode, seconds, waitVideo });
    setMessage(
      mode === "fullscreen"
        ? `Saved. The TV now shows one box at a time, changing every ${seconds} seconds${waitVideo ? " (gallery videos play to the end)" : ""}.`
        : "Saved. The TV now shows all boxes together.",
    );
  }

  return (
    <section className={`${card} space-y-5`}>
      <div className="grid gap-4 sm:grid-cols-2">
        {OPTIONS.map(({ mode: value, title, sub, Preview }) => {
          const active = mode === value;
          return (
            <button
              key={value}
              type="button"
              disabled={disabled}
              onClick={() => { setMode(value); setMessage(""); }}
              aria-pressed={active}
              className={`rounded-2xl border-2 p-4 text-left transition disabled:opacity-60 ${active ? "border-indigo-600 bg-indigo-50 ring-2 ring-indigo-200" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"}`}
            >
              <Preview />
              <div className="mt-3 flex items-start gap-2">
                <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${active ? "border-indigo-600" : "border-slate-300"}`}>
                  {active && <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />}
                </span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="mt-0.5 block text-sm text-slate-500">{sub}</span>
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {mode === "fullscreen" && (
        <label className="flex flex-wrap items-center gap-3 text-sm font-medium">
          Change box every
          <select value={seconds} disabled={disabled} onChange={(event) => { setSeconds(Number(event.target.value)); setMessage(""); }} className="rounded-lg border border-slate-300 bg-white px-3 py-2">
            {FULLSCREEN_SECONDS_OPTIONS.map((s) => <option key={s} value={s}>{s} seconds</option>)}
          </select>
          <span className="font-normal text-slate-500">Loop: Word of the Day → Upcoming Event → Photo Gallery → School News → again</span>
        </label>
      )}

      {mode === "fullscreen" && (
        <label className={`flex items-start gap-3 rounded-xl border p-3 text-sm ${waitVideo ? "border-indigo-200 bg-indigo-50/60" : "border-slate-200"}`}>
          <input
            type="checkbox"
            checked={waitVideo}
            disabled={disabled || !waitReady}
            onChange={(event) => { setWaitVideo(event.target.checked); setMessage(""); }}
            className="mt-0.5 h-4 w-4 accent-indigo-600"
          />
          <span>
            <span className="block font-medium">🎬 Play gallery videos to the end</span>
            <span className="block text-slate-500">When the Photo Gallery box is showing a video, wait until the video finishes before moving to the next box. Photos still change after the time above.</span>
          </span>
        </label>
      )}

      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p>}

      <button type="button" onClick={() => void save()} disabled={disabled || busy || !changed} className={btnPrimary}>
        {busy ? "Saving…" : changed ? "Save" : "Saved"}
      </button>
    </section>
  );
}
