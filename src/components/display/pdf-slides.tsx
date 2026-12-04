"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";

const PAGE_SECONDS = 8; // Har PDF page kitni der dikhega
const MAX_PAGES = 20; // Bahut lambi PDF ho to TV pe sirf pehle 20 pages
const FAIL_SECONDS = 10;

/** Swipe/arrow se PDF ke andar page badalna. true = page badla, false = PDF ka kinara (notice badlo) */
export type PdfControls = { next: () => boolean; prev: () => boolean };

// PDF ke pages ek-ek karke TV pe; saare pages ho jayein to onDone() → agla notice
export function PdfSlides({
  url,
  onDone,
  ref,
  paused = false,
}: {
  url: string;
  onDone: () => void;
  ref?: Ref<PdfControls>;
  /** Popup khula ho to page-timer ruka rahe */
  paused?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  // 1. PDF load karo
  useEffect(() => {
    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | null = null;

    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        loadingTask = pdfjs.getDocument({ url });
        const loaded = await loadingTask.promise;
        if (cancelled) return;
        setDoc(loaded);
      } catch (err) {
        console.error("[pdf] load failed", err);
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
      loadingTask?.destroy(); // PDF aur uska worker memory se hatao
    };
  }, [url]);

  const total = doc ? Math.min(doc.numPages, MAX_PAGES) : 0;

  useImperativeHandle(
    ref,
    () => ({
      next: () => {
        if (page < total) {
          setPage(page + 1);
          return true;
        }
        return false;
      },
      prev: () => {
        if (page > 1) {
          setPage(page - 1);
          return true;
        }
        return false;
      },
    }),
    [page, total],
  );

  // 2. Current page canvas pe banao (screen ke size ke hisaab se, sharp)
  useEffect(() => {
    if (!doc || !canvasRef.current || !boxRef.current) return;
    let task: RenderTask | null = null;
    let cancelled = false;

    (async () => {
      try {
        const pdfPage = await doc.getPage(page);
        if (cancelled || !canvasRef.current || !boxRef.current) return;

        const base = pdfPage.getViewport({ scale: 1 });
        const box = boxRef.current.getBoundingClientRect();
        const fit = Math.min(box.width / base.width, box.height / base.height);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = pdfPage.getViewport({ scale: fit * dpr });

        const canvas = canvasRef.current;
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

        task = pdfPage.render({ canvas, viewport });
        await task.promise;
      } catch (err) {
        if ((err as { name?: string })?.name !== "RenderingCancelledException") console.error("[pdf] render failed", err);
      }
    })();

    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, page]);

  // 3. Timer: agla page, ya aakhri page ke baad agla notice
  useEffect(() => {
    if (failed) {
      const id = setTimeout(() => onDoneRef.current(), FAIL_SECONDS * 1000);
      return () => clearTimeout(id);
    }
    if (!doc || paused) return;
    const id = setTimeout(() => {
      if (page < total) setPage((p) => p + 1);
      else onDoneRef.current();
    }, PAGE_SECONDS * 1000);
    return () => clearTimeout(id);
  }, [doc, page, total, failed, paused]);

  return (
    <div className="flex h-full flex-col items-center gap-[1.5vh]">
      <div ref={boxRef} className="flex h-[64vh] w-full items-center justify-center">
        {failed ? (
          <div className="rounded-[1.5vw] bg-black/30 px-[3vw] py-[4vh] text-center text-[1.6vw]">
            📄 This PDF could not be shown.
          </div>
        ) : !doc ? (
          <div className="text-[1.6vw] text-white/70 animate-pulse">📄 Loading PDF...</div>
        ) : (
          <canvas
            key={page}
            ref={canvasRef}
            className="animate-notice-in rounded-[0.8vw] bg-white shadow-2xl ring-1 ring-white/30"
          />
        )}
      </div>

      {doc && total > 1 && (
        <div className="flex items-center gap-[0.8vw] rounded-full bg-black/35 px-[1.5vw] py-[0.8vh] backdrop-blur-md">
          <span className="text-[1.3vw] font-semibold">
            Page {page} / {total}
          </span>
          <span className="relative h-[0.6vh] w-[10vw] overflow-hidden rounded-full bg-white/25">
            <span
              key={page}
              className="absolute inset-y-0 left-0 bg-white"
              style={{
                animation: `progress ${PAGE_SECONDS}s linear`,
                animationPlayState: paused ? "paused" : "running",
              }}
            />
          </span>
        </div>
      )}
    </div>
  );
}
