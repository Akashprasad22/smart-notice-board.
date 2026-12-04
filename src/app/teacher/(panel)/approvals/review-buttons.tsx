"use client";

import { useState, useTransition } from "react";
import { reviewNotice } from "./actions";

export function ReviewButtons({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function decide(decision: "approve" | "reject") {
    if (decision === "reject" && !confirm("Reject this notice? It will go back to the teacher as a draft.")) return;
    setError(undefined);
    startTransition(async () => {
      const res = await reviewNotice(id, decision);
      if (res.error) setError(res.error);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => decide("approve")}
          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          ✓ Approve
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => decide("reject")}
          className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          ✗ Reject
        </button>
      </div>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
