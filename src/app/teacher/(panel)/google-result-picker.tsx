"use client";

import { useState, useTransition } from "react";
import { disconnectGoogle, previewSheet, type SheetPreview } from "./google-actions";

export type GoogleStatus = { configured: boolean; connected: boolean; email: string | null };

const input =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500";

// Google Sheet se result: connect → link paste → preview → notice mein lagao
// initial = Edit mein pehle se laga result (na badle to server waisa hi rakhta hai)
export function GoogleResultPicker({ google, initial }: { google: GoogleStatus; initial?: SheetPreview }) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState("");
  const [tab, setTab] = useState("");
  const [preview, setPreview] = useState<SheetPreview | null>(null);
  const [chosen, setChosen] = useState<SheetPreview | null>(initial ?? null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function loadPreview() {
    setError(undefined);
    setPreview(null);
    startTransition(async () => {
      const res = await previewSheet(link, tab);
      if (res.error) setError(res.error);
      else if (res.preview) setPreview(res.preview);
    });
  }

  function useResult(e: React.MouseEvent<HTMLButtonElement>) {
    if (!preview) return;
    setChosen(preview);
    // Form mein category = Result, aur title khaali ho to Sheet ka naam
    const form = e.currentTarget.form;
    const category = form?.elements.namedItem("category") as HTMLSelectElement | null;
    const title = form?.elements.namedItem("title") as HTMLInputElement | null;
    if (category) category.value = "result";
    if (title && !title.value.trim()) title.value = preview.result.title;
  }

  function disconnect() {
    if (!confirm("Disconnect your Google account? Published results stay on the TV.")) return;
    startTransition(async () => {
      const res = await disconnectGoogle();
      if (res.error) setError(res.error);
    });
  }

  return (
    <div className="space-y-2">
      {/* Sirf ye do fields form ke saath jaate hain; result server khud Google se laata hai */}
      <input type="hidden" name="result_sheet_id" value={chosen?.sheetId ?? ""} />
      <input type="hidden" name="result_tab" value={chosen?.result.tab ?? ""} />

      {!open && !chosen && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
        >
          📊 Add result from Google Sheet (optional)
        </button>
      )}

      {chosen && (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
          <span className="text-3xl">📊</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-800">
              {chosen.result.title} · {chosen.result.tab}
            </p>
            <p className="text-xs text-emerald-700">
              ✓ {chosen.result.rows.length} rows · {chosen.result.headers.length} columns · TV will show a QR code
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setChosen(null);
              setOpen(true);
            }}
            className="rounded-md border border-red-200 bg-white px-2 py-1 text-xs text-red-600 hover:bg-red-50"
          >
            Remove
          </button>
        </div>
      )}

      {open && !chosen && (
        <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-emerald-900">📊 Result from Google Sheet</p>
            <button type="button" onClick={() => setOpen(false)} className="text-sm text-slate-500 hover:underline">
              Close
            </button>
          </div>

          {!google.configured && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Google is not set up yet. The admin must add <code>GOOGLE_CLIENT_ID</code> and{" "}
              <code>GOOGLE_CLIENT_SECRET</code> to <code>.env.local</code>.
            </p>
          )}

          {google.configured && !google.connected && (
            <div className="space-y-2">
              <p className="text-sm text-slate-600">
                Connect <b>your own</b> Google account once. Only you can read your sheets — the TV and students never
                get access to your Google account.
              </p>
              <a
                href="/api/google/connect"
                className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-800 shadow ring-1 ring-slate-200 hover:bg-slate-50"
              >
                <span className="text-lg">🔗</span> Connect Google account
              </a>
            </div>
          )}

          {google.configured && google.connected && (
            <>
              <p className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                ✅ Connected as <b>{google.email ?? "your Google account"}</b>
                <button type="button" onClick={disconnect} className="text-red-600 hover:underline">
                  Disconnect
                </button>
              </p>
              <label className="block">
                <span className="text-sm font-medium">Google Sheet link</span>
                <input
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  className={input}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium">Tab name (optional)</span>
                <input
                  value={tab}
                  onChange={(e) => setTab(e.target.value)}
                  className={input}
                  placeholder="Leave empty for the first tab"
                />
              </label>
              <p className="text-xs text-slate-500">Row 1 must be headings (e.g. Roll No, Name, Marks, Result).</p>
              <button
                type="button"
                onClick={loadPreview}
                disabled={pending || !link.trim()}
                className="w-full rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {pending ? "Reading sheet..." : "Preview"}
              </button>
            </>
          )}

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

          {preview && (
            <div className="space-y-2">
              <p className="text-sm">
                <b>{preview.result.title}</b> · {preview.result.tab} · {preview.result.rows.length} rows
              </p>
              <div className="max-h-48 overflow-auto rounded-lg border bg-white">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-slate-100">
                    <tr>
                      {preview.result.headers.map((h, i) => (
                        <th key={i} className="px-2 py-1 text-left font-semibold">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.result.rows.slice(0, 5).map((r, i) => (
                      <tr key={i} className="border-t">
                        {r.map((c, j) => (
                          <td key={j} className="px-2 py-1">
                            {c}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {preview.result.rows.length > 5 && (
                <p className="text-xs text-slate-400">…and {preview.result.rows.length - 5} more rows</p>
              )}
              <button
                type="button"
                onClick={useResult}
                className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                ✓ Use this result in the notice
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
