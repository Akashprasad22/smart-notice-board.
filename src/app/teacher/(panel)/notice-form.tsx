"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { categoryThemes } from "@/lib/themes";
import type { NoticeRow } from "@/lib/notices";
import type { NoticeCategory } from "@/lib/types";
import { createNotice, updateNotice, type NoticeFormState } from "./actions";
import { MediaPicker } from "./media-picker";
import { GoogleResultPicker, type GoogleStatus } from "./google-result-picker";

const input =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500";

// ISO time → <input type="datetime-local"> ki value (teacher ke apne timezone mein)
function isoToLocalInput(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Naya notice (initial nahi) ya Edit (initial = purana notice).
 * defaultCategory: Events page se "New event" pe category pehle se Event.
 */
export function NoticeForm({
  google,
  initial,
  defaultCategory = "general",
  title = "➕ New Notice",
  screens = null,
}: {
  google: GoogleStatus;
  initial?: NoticeRow;
  defaultCategory?: NoticeCategory;
  title?: string;
  /** School ke TVs (null = feature abhi set nahi) */
  screens?: { id: string; name: string }[] | null;
}) {
  const editing = Boolean(initial);
  const action = initial ? updateNotice.bind(null, initial.id) : createNotice;
  const [state, formAction, pending] = useActionState<NoticeFormState, FormData>(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  const tzRef = useRef<HTMLInputElement>(null);
  const startRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLInputElement>(null);

  // Edit: "Show from / until" browser ke timezone mein bharo (server pe timezone pata nahi hota)
  useEffect(() => {
    if (!initial) return;
    if (startRef.current) startRef.current.value = isoToLocalInput(initial.start_at);
    if (endRef.current) endRef.current.value = isoToLocalInput(initial.end_at);
  }, [initial]);

  // Naya notice save hone ke baad form khaali karo
  useEffect(() => {
    if (state.success && !editing) formRef.current?.reset();
  }, [state, editing]);

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={() => {
        // Teacher ke computer ka timezone server ko bhejo
        if (tzRef.current) tzRef.current.value = String(new Date().getTimezoneOffset());
      }}
      className="rounded-2xl bg-white p-6 shadow-sm space-y-4"
    >
      <h2 className="text-lg font-semibold">{title}</h2>
      <input ref={tzRef} type="hidden" name="tz_offset" defaultValue="0" />

      <label className="block">
        <span className="text-sm font-medium">Title *</span>
        <input
          name="title"
          required
          maxLength={200}
          defaultValue={initial?.title ?? ""}
          className={input}
          placeholder="Annual Sports Day 2026"
        />
      </label>

      <label className="block">
        <span className="text-sm font-medium">Subtitle</span>
        <input
          name="subtitle"
          maxLength={300}
          defaultValue={initial?.subtitle ?? ""}
          className={input}
          placeholder="All students report by 8 AM"
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium">Category</span>
          <select name="category" defaultValue={initial?.category ?? defaultCategory} className={input}>
            {Object.entries(categoryThemes).map(([key, t]) => (
              <option key={key} value={key}>
                {t.icon} {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium">Priority</span>
          <select name="priority" defaultValue={initial?.priority ?? "normal"} className={input}>
            <option value="low">Low</option>
            <option value="normal">Normal</option>
            <option value="high">High (IMPORTANT badge)</option>
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium">Event date</span>
          <input name="event_date" type="date" defaultValue={initial?.event_date ?? ""} className={input} />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Venue</span>
          <input
            name="venue"
            maxLength={200}
            defaultValue={initial?.venue ?? ""}
            className={input}
            placeholder="Main Ground"
          />
        </label>
      </div>

      <label className="block">
        <span className="text-sm font-medium">Highlights (one per line, max 6)</span>
        <textarea
          name="highlights"
          rows={3}
          defaultValue={(initial?.highlights ?? []).join("\n")}
          className={input}
          placeholder={"100m Race\nRelay\nPrize Distribution"}
        />
      </label>

      {/* Har publish ke baad naya key → picker khaali ho jata hai */}
      <MediaPicker
        key={state.savedAt ?? 0}
        initial={
          initial?.media_path && initial.media_kind && initial.media_url
            ? {
                path: initial.media_path,
                kind: initial.media_kind,
                name: initial.media_name ?? (initial.media_kind === "pdf" ? "PDF" : "Image"),
                url: initial.media_url,
              }
            : undefined
        }
      />

      <GoogleResultPicker
        key={`g-${state.savedAt ?? 0}`}
        google={google}
        initial={
          initial?.result_sheet_id && initial.result_data
            ? { sheetId: initial.result_sheet_id, result: initial.result_data }
            : undefined
        }
      />

      <label className="block">
        <span className="text-sm font-medium">Link (for QR code, optional)</span>
        <input
          name="link_url"
          type="url"
          defaultValue={initial?.link_url ?? ""}
          className={input}
          placeholder="https://..."
        />
      </label>

      {screens && (
        <fieldset className="space-y-2">
          <input type="hidden" name="screens_enabled" value="1" />
          <legend className="text-sm font-medium">🖥️ Show on which TVs?</legend>
          {screens.length === 0 ? (
            <p className="text-xs text-slate-400">All TVs. (The admin can add TV screens in 🖥️ Screens.)</p>
          ) : (
            <>
              <p className="text-xs text-slate-400">Tick none to show on all TVs.</p>
              <div className="flex flex-wrap gap-2">
                {screens.map((s) => (
                  <label key={s.id} className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-sm">
                    <input
                      type="checkbox"
                      name="screen_ids"
                      value={s.id}
                      defaultChecked={initial?.screen_ids?.includes(s.id)}
                      className="size-4"
                    />
                    {s.name}
                  </label>
                ))}
              </div>
            </>
          )}
        </fieldset>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium">Show from</span>
          <input ref={startRef} name="start_at" type="datetime-local" className={input} />
          <span className="text-xs text-slate-400">Leave empty to show immediately</span>
        </label>
        <label className="block">
          <span className="text-sm font-medium">Show until / expiry</span>
          <input ref={endRef} name="end_at" type="datetime-local" className={input} />
          <span className="text-xs text-slate-400">This expiry is shown in the TV Upcoming Event panel. Leave empty to show until deleted.</span>
        </label>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="pinned"
          defaultChecked={Boolean(initial?.pinned)}
          className="size-4 accent-amber-500"
        />
        📌 Pin to top (always show this notice first on the TV)
      </label>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="draft" defaultChecked={initial?.status === "draft"} className="size-4" />
        Save as draft (do not show on TV yet)
      </label>

      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state.success && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>
      )}

      <div className="flex gap-3">
        {editing && (
          <Link
            href="/teacher"
            className="flex-1 rounded-lg border py-2.5 text-center font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
        )}
        <button
          type="submit"
          disabled={pending}
          className="flex-1 rounded-lg bg-indigo-600 py-2.5 font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
        >
          {pending ? "Saving..." : editing ? "Save Changes" : "Publish Notice"}
        </button>
      </div>
    </form>
  );
}
