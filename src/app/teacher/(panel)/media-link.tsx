"use client";

import { useState } from "react";
import { MediaViewer } from "@/components/media-viewer";

// Admin list mein attach file — naye tab ki jagah app ke andar popup mein khulti hai
export function MediaLink({ kind, url, name }: { kind: "image" | "pdf"; url: string; name: string | null }) {
  const [open, setOpen] = useState(false);
  const label = name ?? (kind === "pdf" ? "PDF" : "Image");

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1 inline-flex max-w-full items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600 hover:bg-slate-200"
      >
        <span>{kind === "pdf" ? "📄" : "🖼️"}</span>
        <span className="truncate">{label}</span>
      </button>
      {open && <MediaViewer media={{ kind, url, title: label }} onClose={() => setOpen(false)} />}
    </>
  );
}
