"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import {
  addDailyItem,
  deleteDailyItem,
  saveIdleSettings,
  searchPlace,
  setWeatherPlace,
  type IdleState,
} from "./actions";
import { btnGhost, btnPrimary, card, inputCls } from "../admin-ui";

export type IdleSettings = {
  idle_thought: boolean;
  idle_fact: boolean;
  idle_weather: boolean;
  idle_news: boolean;
  idle_between_notices: boolean;
  builtin_content: boolean;
  news_sources: string[];
  news_blocklist: string | null;
};

function Toggle({ name, label, hint, defaultChecked }: { name: string; label: string; hint?: string; defaultChecked: boolean }) {
  return (
    <label className="flex items-start gap-3 rounded-xl border p-3 text-sm hover:bg-slate-50">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 size-4" />
      <span>
        <b>{label}</b>
        {hint && <span className="block text-slate-500">{hint}</span>}
      </span>
    </label>
  );
}

export function IdleSettingsForm({
  initial,
  sources,
}: {
  initial: IdleSettings;
  sources: { key: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState<IdleState, FormData>(saveIdleSettings, {});
  return (
    <form action={formAction} className={`${card} space-y-4`}>
      <h2 className="font-semibold">📺 What to show when there are no notices</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Toggle name="idle_thought" label="💡 Thought of the Day" hint="Changes every day" defaultChecked={initial.idle_thought} />
        <Toggle name="idle_fact" label="🧠 Quick Fact" hint="Changes every day" defaultChecked={initial.idle_fact} />
        <Toggle name="idle_weather" label="🌤️ Weather forecast" hint="Today + next 5 days" defaultChecked={initial.idle_weather} />
        <Toggle name="idle_news" label="📰 Student & education news" hint="Live, refreshed every 30 min" defaultChecked={initial.idle_news} />
      </div>
      <Toggle
        name="idle_between_notices"
        label="Also show these between notices"
        hint="When ON, one of these slides appears after every 3 notices — even when notices exist."
        defaultChecked={initial.idle_between_notices}
      />
      <Toggle
        name="builtin_content"
        label="Use built-in thoughts & facts"
        hint="70+ ready-made thoughts and facts. Turn OFF to show only the ones you add below."
        defaultChecked={initial.builtin_content}
      />

      <div className="space-y-2">
        <p className="text-sm font-medium">📰 News sources</p>
        <div className="flex flex-wrap gap-2">
          {sources.map((s) => (
            <label key={s.key} className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-sm">
              <input type="checkbox" name="news_sources" value={s.key} defaultChecked={initial.news_sources.includes(s.key)} className="size-4" />
              {s.name}
            </label>
          ))}
        </div>
      </div>

      <label className="block">
        <span className="text-sm font-medium">🚫 Never show news with these words (comma separated)</span>
        <input
          name="news_blocklist"
          defaultValue={initial.news_blocklist ?? ""}
          className={inputCls}
          placeholder="e.g. strike, protest, politics"
        />
        <span className="text-xs text-slate-400">
          Crime, violence and other unsafe words are always blocked automatically.
        </span>
      </label>

      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state.success && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>}
      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Saving..." : "Save"}
      </button>
    </form>
  );
}

export function WeatherPlacePicker({ current }: { current: string | null }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ label: string; short: string; lat: number; lon: number }[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const [pending, startTransition] = useTransition();

  return (
    <div className={`${card} space-y-3`}>
      <h2 className="font-semibold">🌤️ Weather location</h2>
      <p className="text-sm text-slate-600">
        Current: <b>{current ?? "not set"}</b>
      </p>
      <div className="flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              (e.currentTarget.nextElementSibling as HTMLButtonElement | null)?.click();
            }
          }}
          className={`${inputCls} mt-0`}
          placeholder="Type your city, e.g. Kolkata"
        />
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              setMsg(undefined);
              const r = await searchPlace(q);
              setResults(r.results);
              if (r.error) setMsg({ ok: false, text: r.error });
            })
          }
          className={btnPrimary}
        >
          Search
        </button>
      </div>
      {results.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {results.map((r) => (
            <li key={`${r.lat},${r.lon}`} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span>📍 {r.label}</span>
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    const res = await setWeatherPlace(r.short, r.lat, r.lon);
                    if (res.error) setMsg({ ok: false, text: res.error });
                    else {
                      setResults([]);
                      setQ("");
                      setMsg({ ok: true, text: `Weather set to ${r.short} ✓` });
                    }
                  })
                }
                className={btnGhost}
              >
                Use this
              </button>
            </li>
          ))}
        </ul>
      )}
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>}
      <p className="text-xs text-slate-400">Weather data: Open-Meteo (free, no key needed).</p>
    </div>
  );
}

export function AddDailyForm() {
  const [state, formAction, pending] = useActionState<IdleState, FormData>(addDailyItem, {});
  const [kind, setKind] = useState<"thought" | "fact">("thought");
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className={`${card} space-y-3`}>
      <h2 className="font-semibold">➕ Add your own</h2>
      <div className="flex gap-2">
        {(["thought", "fact"] as const).map((k) => (
          <label
            key={k}
            className={`cursor-pointer rounded-full px-3 py-1 text-sm ${kind === k ? "bg-slate-900 text-white" : "bg-slate-100"}`}
          >
            <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
            {k === "thought" ? "💡 Thought" : "🧠 Quick Fact"}
          </label>
        ))}
      </div>
      <textarea name="text" required rows={3} maxLength={400} className={inputCls} placeholder={kind === "thought" ? "Write a thought..." : "Write an interesting fact..."} />
      <div className="grid gap-3 sm:grid-cols-2">
        {kind === "thought" && (
          <label className="block">
            <span className="text-sm">By (optional)</span>
            <input name="author" maxLength={80} className={inputCls} placeholder="Dr. A.P.J. Abdul Kalam" />
          </label>
        )}
        <label className="block">
          <span className="text-sm">Show on a special day (optional)</span>
          <input name="show_on" type="date" className={inputCls} />
        </label>
      </div>
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state.success && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>}
      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Adding..." : "Add"}
      </button>
    </form>
  );
}

export function DeleteDailyButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm("Delete this item?")) startTransition(async () => void (await deleteDailyItem(id)));
      }}
      className="rounded-md border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
    >
      Delete
    </button>
  );
}
