"use client";

/* eslint-disable @next/next/no-img-element -- QR code data URL */

import { useEffect, useState } from "react";
import QRCode from "qrcode";

// TV pe QR code — student phone se scan karke apna result dekhe
export function QrCard({ url, label }: { url: string; label: string }) {
  const [src, setSrc] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(url, { margin: 1, width: 480, errorCorrectionLevel: "M" })
      .then((data) => {
        if (!cancelled) setSrc(data);
      })
      .catch((err) => console.error("[qr]", err));
    return () => {
      cancelled = true;
    };
  }, [url]);

  return (
    <div className="inline-flex items-center gap-[1.5vw] rounded-[1.2vw] bg-white p-[1vw] pr-[2vw] text-slate-900 shadow-2xl [text-shadow:none]">
      <div className="h-[11vw] w-[11vw] shrink-0 overflow-hidden rounded-[0.6vw] bg-slate-100">
        {src && <img src={src} alt="QR code" className="h-full w-full" />}
      </div>
      <div>
        <p className="text-[1.6vw] font-extrabold leading-tight">📱 Scan to check</p>
        <p className="text-[1.6vw] font-extrabold leading-tight">your result</p>
        <p className="mt-[0.8vh] text-[1vw] text-slate-500">{label}</p>
      </div>
    </div>
  );
}
