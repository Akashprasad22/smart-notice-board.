"use client";

/* eslint-disable @next/next/no-img-element -- Supabase Storage ki image seedha dikhani hai */

import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";

export type ViewerMedia = { kind: "image" | "pdf"; url: string; title?: string };

const IDLE_CLOSE_MS = 2 * 60 * 1000; // 2 minute koi na chhue → popup band, TV wapas slideshow pe
const ZOOMS = [1, 1.5, 2, 3];

// Image / PDF app ke andar hi fullscreen popup mein — koi naya tab ya bahar ka app nahi
export function MediaViewer({ media, onClose }: { media: ViewerMedia; onClose: () => void }) {
  const [zoomIdx, setZoomIdx] = useState(0);
  const zoom = ZOOMS[zoomIdx];

  // PDF state
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const total = doc?.numPages ?? 0;

  const nextPage = useCallback(() => setPage((p) => (total ? Math.min(total, p + 1) : p)), [total]);
  const prevPage = useCallback(() => setPage((p) => Math.max(1, p - 1)), []);

  // ---- Auto-close jab koi use na kar raha ho ----
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const poke = useCallback(() => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(onClose, IDLE_CLOSE_MS);
  }, [onClose]);
  useEffect(() => {
    poke();
    return () => {
      if (idleTimer.current) clearTimeout(idleTimer.current);
    };
  }, [poke]);

  // ---- Keyboard: Esc band, ← → page, + − zoom ----
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      poke();
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" || e.key === "PageDown") nextPage();
      else if (e.key === "ArrowLeft" || e.key === "PageUp") prevPage();
      else if (e.key === "+" || e.key === "=") setZoomIdx((z) => Math.min(ZOOMS.length - 1, z + 1));
      else if (e.key === "-") setZoomIdx((z) => Math.max(0, z - 1));
    }
    // (TV ka slideshow popup khula hone pe apni keys khud ignore karta hai)
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, nextPage, prevPage, poke]);

  // ---- PDF load ----
  useEffect(() => {
    if (media.kind !== "pdf") return;
    let cancelled = false;
    let task: PDFDocumentLoadingTask | null = null;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        task = pdfjs.getDocument({ url: media.url });
        const loaded = await task.promise;
        if (!cancelled) setDoc(loaded);
      } catch (err) {
        console.error("[viewer] pdf load failed", err);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      task?.destroy();
    };
  }, [media]);

  // ---- PDF page render (screen me fit × zoom) ----
  useEffect(() => {
    if (!doc || !canvasRef.current || !stageRef.current) return;
    let cancelled = false;
    let render: RenderTask | null = null;
    (async () => {
      try {
        const p = await doc.getPage(page);
        if (cancelled || !canvasRef.current || !stageRef.current) return;
        const base = p.getViewport({ scale: 1 });
        const box = stageRef.current.getBoundingClientRect();
        const fit = Math.min((box.width - 32) / base.width, (box.height - 32) / base.height);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = p.getViewport({ scale: fit * zoom * dpr });
        const canvas = canvasRef.current;
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
        render = p.render({ canvas, viewport });
        await render.promise;
      } catch (err) {
        if ((err as { name?: string })?.name !== "RenderingCancelledException") console.error("[viewer] render failed", err);
      }
    })();
    return () => {
      cancelled = true;
      render?.cancel();
    };
  }, [doc, page, zoom]);

  // ---- Swipe (sirf zoom 1x pe — zoom pe ungli se scroll hota hai) ----
  const swipe = useRef<{ x: number; y: number } | null>(null);
  function onPointerDown(e: React.PointerEvent) {
    poke();
    if (zoom === 1 && !(e.target as HTMLElement).closest("button")) swipe.current = { x: e.clientX, y: e.clientY };
  }
  function onPointerUp(e: React.PointerEvent) {
    const s = swipe.current;
    swipe.current = null;
    if (!s || media.kind !== "pdf") return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) nextPage();
      else prevPage();
    }
  }

  const btn =
    "flex items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition hover:bg-white/30 disabled:opacity-30 disabled:hover:bg-white/15 cursor-pointer";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={media.title ?? (media.kind === "pdf" ? "PDF" : "Image")}
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 text-white backdrop-blur-md select-none"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerMove={poke}
    >
      {/* Top bar: title + zoom + ✕ */}
      <div className="flex items-center gap-4 px-6 py-4 bg-black/50">
        <span className="text-2xl">{media.kind === "pdf" ? "📄" : "🖼️"}</span>
        <p className="min-w-0 flex-1 truncate text-xl font-semibold">{media.title ?? ""}</p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoomIdx((z) => Math.max(0, z - 1))}
            disabled={zoomIdx === 0}
            className={`${btn} h-12 w-12 text-2xl`}
          >
            −
          </button>
          <span className="w-16 text-center text-lg tabular-nums">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoomIdx((z) => Math.min(ZOOMS.length - 1, z + 1))}
            disabled={zoomIdx === ZOOMS.length - 1}
            className={`${btn} h-12 w-12 text-2xl`}
          >
            +
          </button>
        </div>

        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="ml-2 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-red-600 text-3xl font-bold text-white shadow-lg hover:bg-red-500"
        >
          ✕
        </button>
      </div>

      {/* Content */}
      <div ref={stageRef} className={`relative flex-1 ${zoom > 1 ? "overflow-auto" : "overflow-hidden"}`}>
        <div className="flex min-h-full min-w-full items-center justify-center p-4">
          {media.kind === "image" && (
            <img
              src={media.url}
              alt={media.title ?? ""}
              draggable={false}
              className="max-w-none rounded-lg shadow-2xl"
              style={
                zoom === 1
                  ? { maxWidth: "100%", maxHeight: "calc(100vh - 7rem)", objectFit: "contain" }
                  : { height: `calc((100vh - 7rem) * ${zoom})`, width: "auto" }
              }
            />
          )}

          {media.kind === "pdf" &&
            (failed ? (
              <p className="text-2xl">📄 This PDF could not be opened.</p>
            ) : !doc ? (
              <p className="animate-pulse text-2xl text-white/70">📄 Loading PDF...</p>
            ) : (
              <canvas ref={canvasRef} className="rounded-md bg-white shadow-2xl" />
            ))}
        </div>
      </div>

      {/* PDF page controls */}
      {media.kind === "pdf" && doc && total > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous page"
            onClick={prevPage}
            disabled={page === 1}
            className={`${btn} absolute left-6 top-1/2 h-20 w-20 -translate-y-1/2 text-5xl`}
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Next page"
            onClick={nextPage}
            disabled={page === total}
            className={`${btn} absolute right-6 top-1/2 h-20 w-20 -translate-y-1/2 text-5xl`}
          >
            ›
          </button>
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-6 py-2 text-xl font-semibold backdrop-blur-md">
            Page {page} / {total}
          </div>
        </>
      )}
    </div>
  );
}
