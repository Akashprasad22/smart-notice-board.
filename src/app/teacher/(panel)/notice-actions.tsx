"use client";

import { useState, useTransition } from "react";
import { deleteNotice, setNoticePinned, setNoticeStatus } from "./actions";

export function NoticeRowActions({ id, status, pinned }: { id: string; status: string; pinned: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function togglePin() {
    setError(undefined);
    startTransition(async () => {
      const res = await setNoticePinned(id, !pinned);
      if (res.error) setError(res.error);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2 text-xs">
        <button
          disabled={pending}
          onClick={togglePin}
          title={pinned ? "Remove from top" : "Always show this notice first on the TV"}
          className={`rounded-md border px-2 py-1 disabled:opacity-50 ${
            pinned ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100" : "hover:bg-slate-50"
          }`}
        >
          {pinned ? "📌 Unpin" : "📌 Pin"}
        </button>
        <button
          disabled={pending}
          onClick={() => startTransition(() => setNoticeStatus(id, status === "live" ? "draft" : "live"))}
          className="rounded-md border px-2 py-1 hover:bg-slate-50 disabled:opacity-50"
        >
          {status === "live" ? "Hide" : "Publish"}
        </button>
        <button
          disabled={pending}
          onClick={() => {
            if (confirm("Delete this notice? This cannot be undone.")) {
              startTransition(() => deleteNotice(id));
            }
          }}
          className="rounded-md border border-red-200 px-2 py-1 text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          Delete
        </button>
      </div>
      {error && <span className="max-w-56 text-right text-xs text-red-600">{error}</span>}
    </div>
  );
}
