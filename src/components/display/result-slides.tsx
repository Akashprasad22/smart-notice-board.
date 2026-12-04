"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { ResultData } from "@/lib/results";
import type { PdfControls } from "./pdf-slides";

const ROWS_PER_PAGE = 8;
const PAGE_SECONDS = 7;
const MAX_PAGES = 10; // Bahut bada result ho to TV pe pehle 80 rows; poora result QR se phone pe

// Google Sheet ka result TV pe: 8-8 rows ke pages; saare pages ke baad onDone() → agla notice
export function ResultSlides({
  result,
  onDone,
  ref,
  paused = false,
}: {
  result: ResultData;
  onDone: () => void;
  ref?: Ref<PdfControls>;
  paused?: boolean;
}) {
  const [page, setPage] = useState(1);
  const total = Math.max(1, Math.min(MAX_PAGES, Math.ceil(result.rows.length / ROWS_PER_PAGE)));
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  // Swipe / arrow se pages (PDF jaisa hi)
  useImperativeHandle(
    ref,
    () => ({
      next: () => (page < total ? (setPage(page + 1), true) : false),
      prev: () => (page > 1 ? (setPage(page - 1), true) : false),
    }),
    [page, total],
  );

  useEffect(() => {
    if (paused) return;
    const id = setTimeout(() => {
      if (page < total) setPage((p) => p + 1);
      else onDoneRef.current();
    }, PAGE_SECONDS * 1000);
    return () => clearTimeout(id);
  }, [page, total, paused]);

  const start = (page - 1) * ROWS_PER_PAGE;
  const rows = result.rows.slice(start, start + ROWS_PER_PAGE);
  const shownTotal = Math.min(result.rows.length, MAX_PAGES * ROWS_PER_PAGE);

  return (
    <div className="flex h-full flex-col gap-[1.5vh] [text-shadow:none]">
      <div className="overflow-hidden rounded-[1.2vw] bg-white/95 text-slate-900 shadow-2xl ring-1 ring-white/40">
        <table className="w-full table-fixed text-left">
          <thead className="bg-slate-900 text-white">
            <tr>
              {result.headers.map((h, i) => (
                <th key={i} className="truncate px-[1vw] py-[1.4vh] text-[1.15vw] font-bold uppercase tracking-wide">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody key={page} className="animate-notice-in">
            {rows.map((r, i) => (
              <tr key={i} className={i % 2 ? "bg-slate-100" : "bg-white"}>
                {r.map((c, j) => (
                  <td key={j} className="truncate px-[1vw] py-[1.2vh] text-[1.3vw] font-medium">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between gap-[1vw] text-[1.2vw]">
        <span className="rounded-full bg-black/35 px-[1.2vw] py-[0.6vh] backdrop-blur-md">
          Rows {start + 1}–{start + rows.length} of {shownTotal}
          {result.rows.length > shownTotal && " (scan QR for all)"}
        </span>
        {total > 1 && (
          <span className="flex items-center gap-[0.8vw] rounded-full bg-black/35 px-[1.2vw] py-[0.6vh] backdrop-blur-md">
            Page {page} / {total}
            <span className="relative h-[0.6vh] w-[8vw] overflow-hidden rounded-full bg-white/25">
              <span
                key={page}
                className="absolute inset-y-0 left-0 bg-white"
                style={{
                  animation: `progress ${PAGE_SECONDS}s linear`,
                  animationPlayState: paused ? "paused" : "running",
                }}
              />
            </span>
          </span>
        )}
      </div>
    </div>
  );
}
