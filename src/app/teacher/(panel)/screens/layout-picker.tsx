"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { LAYOUTS, ZONES, normalizeZones, type LayoutKey, type ZoneKey } from "@/lib/layouts";
import { saveDefaultLayout, setScreenLayout } from "./actions";
import { btnPrimary, card } from "../admin-ui";

const LAYOUT_KEYS = Object.keys(LAYOUTS) as LayoutKey[];
const ZONE_KEYS = Object.keys(ZONES) as ZoneKey[];
const PART_COLORS = ["bg-indigo-500", "bg-emerald-500", "bg-amber-500"];
const PART_ICONS = ["🟦", "🟩", "🟧"];

// Chhota sa TV ka nakshaa — har layout kaisa dikhega
export function Diagram({ layout, zones, active }: { layout: LayoutKey; zones?: ZoneKey[]; active?: boolean }) {
  const L = LAYOUTS[layout];
  return (
    <div
      className={`flex aspect-video w-full flex-col overflow-hidden rounded-md border-2 ${active ? "border-indigo-600" : "border-slate-300"} bg-slate-900 p-[3px]`}
    >
      <div className="mb-[2px] h-[12%] rounded-sm bg-slate-600" />
      <div className="grid min-h-0 flex-1 gap-[2px]" style={{ gridTemplateColumns: L.cols }}>
        {Array.from({ length: L.zones }, (_, i) => (
          <div
            key={i}
            className={`flex items-center justify-center rounded-sm text-[10px] font-bold leading-none text-white ${PART_COLORS[i]}`}
          >
            {zones ? ZONES[zones[i]].label.split(" ")[0] : i + 1}
          </div>
        ))}
      </div>
      <div className="mt-[2px] h-[9%] rounded-sm bg-yellow-400/80" />
    </div>
  );
}

/**
 * Layout + har hisse ka content chunne wala box (sirf UI).
 * `name` diya ho to form ke saath hidden fields bhi bhejta hai (Add screen form).
 */
export function LayoutChooser({
  layout,
  zones,
  onChange,
  name,
}: {
  layout: LayoutKey;
  zones: ZoneKey[];
  onChange: (layout: LayoutKey, zones: ZoneKey[]) => void;
  name?: boolean;
}) {
  return (
    <div className="space-y-3">
      {name && (
        <>
          <input type="hidden" name="layout" value={layout} />
          <input type="hidden" name="zones" value={zones.join(",")} />
        </>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {LAYOUT_KEYS.map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => onChange(l, normalizeZones(l, zones))}
            className={`rounded-lg p-1.5 text-center text-xs transition ${layout === l ? "bg-white shadow ring-2 ring-indigo-500" : "hover:bg-white"}`}
          >
            <Diagram layout={l} zones={layout === l ? zones : undefined} active={layout === l} />
            <span className="mt-1 block font-medium">{LAYOUTS[l].label}</span>
          </button>
        ))}
      </div>

      {LAYOUTS[layout].zones > 1 && (
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${LAYOUTS[layout].zones}, minmax(0, 1fr))` }}>
          {zones.map((z, i) => (
            <label key={i} className="block text-xs">
              <span className="font-medium">
                {PART_ICONS[i]} Part {i + 1} shows
              </span>
              <select
                value={z}
                onChange={(e) => {
                  const next = [...zones];
                  next[i] = e.target.value as ZoneKey;
                  onChange(layout, next);
                }}
                className="mt-1 w-full rounded-lg border bg-white px-2 py-1.5 text-sm"
              >
                {ZONE_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {ZONES[k].label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

// Har saved TV ke andar: layout badlo + Save
export function LayoutPicker({
  screenId,
  initialLayout,
  initialZones,
  enabled,
}: {
  screenId: string;
  initialLayout: LayoutKey;
  initialZones: ZoneKey[];
  enabled: boolean;
}) {
  const [layout, setLayout] = useState<LayoutKey>(initialLayout);
  const [zones, setZones] = useState<ZoneKey[]>(normalizeZones(initialLayout, initialZones));
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const changed = layout !== initialLayout || zones.join() !== normalizeZones(initialLayout, initialZones).join();
  const [showPreview, setShowPreview] = useState(false);

  return (
    <div className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3">
      <p className="text-sm font-semibold">🪟 Split screen layout</p>
      {showPreview && <LivePreview layout={layout} zones={zones} screenId={screenId} />}
      <LayoutChooser
        layout={layout}
        zones={zones}
        onChange={(l, z) => {
          setLayout(l);
          setZones(z);
          setMsg(undefined);
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={pending || !changed || !enabled}
          onClick={() =>
            startTransition(async () => {
              const r = await setScreenLayout(screenId, layout, zones);
              setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: "Layout saved ✓ — the TV changes within a minute." });
            })
          }
          className={btnPrimary}
        >
          {pending ? "Saving..." : "Save layout"}
        </button>
        <button
          type="button"
          onClick={() => setShowPreview((v) => !v)}
          className="rounded-lg border bg-white px-3 py-2 text-sm hover:bg-slate-50"
        >
          {showPreview ? "Hide preview" : "👁️ Show preview"}
        </button>
        {!enabled && <span className="text-xs text-amber-700">Run migration 010 to save layouts.</span>}
      </div>
      {msg && <p className={`text-xs ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>}
    </div>
  );
}

/**
 * 📺 Isi page pe chhota live TV preview — naya tab nahi khulta.
 * Poora 1920×1080 TV render karke box ke size mein chhota (scale) kar deta hai.
 */
export function LivePreview({ layout, zones, screenId }: { layout: LayoutKey; zones: ZoneKey[]; screenId?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);
  // Har badlav pe iframe dobara load na ho — thoda ruk ke (0.6s) naya layout lagao
  const [src, setSrc] = useState("");
  const wanted = `/display?${screenId ? `screen=${screenId}&` : ""}layout=${layout}&zones=${zones.join(",")}`;

  useEffect(() => {
    const id = setTimeout(() => setSrc(wanted), src ? 600 : 0);
    return () => clearTimeout(id);
  }, [wanted, src]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / 1920));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={boxRef} className="relative aspect-video w-full overflow-hidden rounded-xl bg-black ring-1 ring-slate-300">
      {src && (
        <iframe
          key={src}
          src={src}
          title="TV preview"
          tabIndex={-1}
          className="pointer-events-none absolute left-0 top-0 origin-top-left border-0"
          style={{ width: 1920, height: 1080, transform: `scale(${scale})` }}
        />
      )}
      <span className="absolute left-2 top-2 rounded bg-black/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
        Live preview
      </span>
    </div>
  );
}

// Screens page ke upar hamesha dikhne wala section: layout chuno → "Save & show on TV" (redirect nahi)
export function SplitScreenSection({
  initialLayout,
  initialZones,
  enabled,
  hasScreens,
}: {
  initialLayout: LayoutKey;
  initialZones: ZoneKey[];
  enabled: boolean;
  hasScreens: boolean;
}) {
  const [layout, setLayout] = useState<LayoutKey>(initialLayout);
  const [zones, setZones] = useState<ZoneKey[]>(normalizeZones(initialLayout, initialZones));
  const [saved, setSaved] = useState({ layout: initialLayout, zones: normalizeZones(initialLayout, initialZones).join() });
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const changed = layout !== saved.layout || zones.join() !== saved.zones;

  function save() {
    setMsg(undefined);
    startTransition(async () => {
      const r = await saveDefaultLayout(layout, zones);
      if (r.error) setMsg({ ok: false, text: r.error });
      else {
        setSaved({ layout, zones: zones.join() });
        setMsg({ ok: true, text: `✓ Saved! The TV now shows “${LAYOUTS[layout].label}”.` });
      }
    });
  }

  return (
    <section className={`${card} mb-5 space-y-4 border-2 border-indigo-200`}>
      <div>
        <h2 className="text-lg font-semibold">🪟 Split Screen</h2>
        <p className="text-sm text-slate-500">
          Divide the TV into 2 or 3 parts — e.g. notices on the left and weather, thought &amp; news on the right. Choose
          a layout, check the live preview, then press <b>Save &amp; show on TV</b>. The TV changes automatically.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <LayoutChooser
          layout={layout}
          zones={zones}
          onChange={(l, z) => {
            setLayout(l);
            setZones(z);
            setMsg(undefined);
          }}
        />
        <LivePreview layout={layout} zones={zones} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={pending || !changed || !enabled} className={btnPrimary}>
          {pending ? "Saving..." : "💾 Save & show on TV"}
        </button>
        <span className="text-xs text-slate-500">
          Now on TV: <b>{LAYOUTS[saved.layout].label}</b>
          {hasScreens && " · applies to TVs opened with plain /display (each registered TV below has its own layout)"}
        </span>
      </div>
      {!enabled && <p className="text-sm text-amber-700">⚠️ Run migration 011 in Supabase to save this layout.</p>}
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>}
    </section>
  );
}
