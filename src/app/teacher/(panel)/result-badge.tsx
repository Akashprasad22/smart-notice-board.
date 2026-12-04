"use client";

import { useState, useTransition } from "react";
import { refreshResult } from "./google-actions";

// Admin list mein: "📊 Result · 120 rows · updated ..." + Refresh from Google
export function ResultBadge({
  noticeId,
  rows,
  fetchedAt,
  canRefresh,
}: {
  noticeId: string;
  rows: number;
  fetchedAt: string | null;
  canRefresh: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();

  function refresh() {
    setMsg(undefined);
    startTransition(async () => {
      const res = await refreshResult(noticeId);
      setMsg(res.error ? { ok: false, text: res.error } : { ok: true, text: "Updated from Google ✓" });
    });
  }

  return (
    <div className="mt-1 space-y-1">
      <div className="inline-flex flex-wrap items-center gap-2 rounded-md bg-emerald-50 px-2 py-0.5 text-xs text-emerald-800">
        📊 Result · {rows} rows
        {fetchedAt && <span className="text-emerald-600">· updated {new Date(fetchedAt).toLocaleString("en-IN")}</span>}
        {canRefresh && (
          <button
            type="button"
            onClick={refresh}
            disabled={pending}
            className="rounded border border-emerald-300 bg-white px-1.5 hover:bg-emerald-100 disabled:opacity-50"
          >
            {pending ? "Refreshing..." : "↻ Refresh from Google"}
          </button>
        )}
      </div>
      {msg && <p className={`text-xs ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>}
    </div>
  );
}
