"use client";

import { useState, useTransition } from "react";
import { deleteExpiredNotices, deleteUnusedFiles } from "./actions";
import { btnGhost, card } from "../admin-ui";

export function CleanupPanel({ expiredOld, unusedCount }: { expiredOld: number; unusedCount: number | null }) {
  const [days, setDays] = useState(30);
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();

  function run(fn: () => Promise<{ error?: string; success?: string }>, question: string) {
    if (!confirm(question)) return;
    setMsg(undefined);
    startTransition(async () => {
      const r = await fn();
      setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: r.success ?? "Done" });
    });
  }

  return (
    <section className={`${card} space-y-4`}>
      <h2 className="font-semibold">🧹 Clean up</h2>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border p-4">
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-medium">Delete old expired notices</p>
          <p className="text-slate-500">Removes notices (and their files) whose “Show until” date passed long ago.</p>
        </div>
        <label className="text-sm">
          Expired more than{" "}
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="rounded border px-2 py-1">
            {[7, 30, 60, 90, 180, 365].map((d) => (
              <option key={d} value={d}>
                {d} days
              </option>
            ))}
          </select>{" "}
          ago
        </label>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            run(
              () => deleteExpiredNotices(days),
              `Permanently delete notices that expired more than ${days} days ago, with their files? This cannot be undone.`,
            )
          }
          className={`${btnGhost} border-red-200 text-red-600 hover:bg-red-50`}
        >
          Delete
        </button>
      </div>
      <p className="-mt-2 text-xs text-slate-400">{expiredOld} notice(s) expired more than 30 days ago right now.</p>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border p-4">
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-medium">Delete unused files</p>
          <p className="text-slate-500">
            Files that were uploaded but are not attached to any notice or the logo (older than 1 day).
            {unusedCount !== null && <b> Found: {unusedCount}</b>}
          </p>
        </div>
        <button
          type="button"
          disabled={pending || unusedCount === 0}
          onClick={() => run(deleteUnusedFiles, "Permanently delete all unused files? This cannot be undone.")}
          className={`${btnGhost} border-red-200 text-red-600 hover:bg-red-50`}
        >
          Delete unused
        </button>
      </div>

      {pending && <p className="text-sm text-slate-500">Working...</p>}
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>}
    </section>
  );
}
