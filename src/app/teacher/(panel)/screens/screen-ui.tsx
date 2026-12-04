"use client";

import { useActionState, useState, useTransition } from "react";
import { createScreen, deleteScreen, renameScreen, type ScreenState } from "./actions";
import { btnGhost, btnPrimary, card, inputCls } from "../admin-ui";
import { isLayout, LAYOUTS, normalizeZones, type LayoutKey, type ZoneKey } from "@/lib/layouts";
import { LayoutChooser, LayoutPicker } from "./layout-picker";

export function AddScreenForm() {
  const [state, formAction, pending] = useActionState<ScreenState, FormData>(createScreen, {});
  const [layout, setLayout] = useState<LayoutKey>("full");
  const [zones, setZones] = useState<ZoneKey[]>(LAYOUTS.full.defaults);
  return (
    <form action={formAction} className={`${card} space-y-3`}>
      <h2 className="font-semibold">➕ Add a TV screen</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium">Screen name *</span>
          <input name="name" required maxLength={80} className={inputCls} placeholder="Main Gate TV" />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Location</span>
          <input name="location" maxLength={120} className={inputCls} placeholder="Ground floor, near reception" />
        </label>
      </div>
      <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3">
        <p className="mb-2 text-sm font-semibold">🪟 Layout for this TV</p>
        <LayoutChooser
          name
          layout={layout}
          zones={zones}
          onChange={(l, z) => {
            setLayout(l);
            setZones(z);
          }}
        />
      </div>
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state.success && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>}
      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Adding..." : "Add screen"}
      </button>
    </form>
  );
}

export function ScreenRow({
  s,
  online,
  lastSeen,
  layoutEnabled,
}: {
  s: { id: string; name: string; location: string | null; layout?: string | null; zones?: string[] | null };
  online: boolean;
  lastSeen: string | null;
  layoutEnabled: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(s.name);
  const [location, setLocation] = useState(s.location ?? "");
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const path = `/display?screen=${s.id}`;

  function copy() {
    navigator.clipboard.writeText(`${window.location.origin}${path}`).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <li className={`${card} space-y-3`}>
      <div className="flex flex-wrap items-start gap-3">
        <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${online ? "bg-emerald-500 shadow-[0_0_8px] shadow-emerald-400" : "bg-slate-300"}`} />
        <div className="min-w-0 flex-1">
          {editing ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <input value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg border px-3 py-1.5 text-sm" />
              <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Location" className="rounded-lg border px-3 py-1.5 text-sm" />
            </div>
          ) : (
            <>
              <p className="font-semibold">🖥️ {s.name}</p>
              {s.location && <p className="text-sm text-slate-500">📍 {s.location}</p>}
            </>
          )}
          <p className="mt-1 text-xs text-slate-500">
            {online ? "🟢 Online" : "⚪ Offline"}
            {lastSeen && ` · last seen ${new Date(lastSeen).toLocaleString("en-IN")}`}
            {!lastSeen && " · never connected"}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
        <code className="min-w-0 flex-1 truncate text-slate-600">{path}</code>
        <button type="button" onClick={copy} className="rounded border bg-white px-2 py-1 hover:bg-slate-100">
          {copied ? "✓ Copied" : "📋 Copy TV link"}
        </button>
        <a href={path} target="_blank" className="rounded border bg-white px-2 py-1 hover:bg-slate-100">
          Open ↗
        </a>
      </div>

      <LayoutPicker
        screenId={s.id}
        initialLayout={isLayout(s.layout) ? s.layout : "full"}
        initialZones={normalizeZones(isLayout(s.layout) ? s.layout : "full", s.zones)}
        enabled={layoutEnabled}
      />

      <div className="flex gap-2">
        {editing ? (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const r = await renameScreen(s.id, name, location);
                  if (r.error) setError(r.error);
                  else setEditing(false);
                })
              }
              className={btnPrimary}
            >
              Save
            </button>
            <button type="button" onClick={() => setEditing(false)} className={btnGhost}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => setEditing(true)} className={btnGhost}>
              ✏️ Rename
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (!confirm(`Delete “${s.name}”? Notices targeted only at this TV will show on all TVs.`)) return;
                startTransition(async () => {
                  const r = await deleteScreen(s.id);
                  if (r.error) setError(r.error);
                });
              }}
              className={`${btnGhost} border-red-200 text-red-600 hover:bg-red-50`}
            >
              Delete
            </button>
          </>
        )}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </li>
  );
}
