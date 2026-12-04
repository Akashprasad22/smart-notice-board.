"use client";

import { useEffect } from "react";

const CHECK_MS = 2 * 60_000; // har 2 minute

/**
 * 🔄 Website ka naya version live hua (naya deploy) → TV khud reload ho jaye.
 * Kisi school ka TV kabhi chhoona na pade.
 */
export function useAutoUpdate() {
  useEffect(() => {
    let first: string | null = null;
    let stopped = false;

    async function check() {
      if (stopped || !navigator.onLine) return;
      try {
        const res = await fetch(`/api/tv/version?t=${Date.now()}`, { cache: "no-store" });
        if (!res.ok) return;
        const { version } = (await res.json()) as { version?: string };
        if (!version) return;
        if (first === null) first = version;
        else if (version !== first) {
          stopped = true;
          window.location.reload();
        }
      } catch {
        // internet nahi — agli baar
      }
    }

    void check();
    const timer = setInterval(() => void check(), CHECK_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, []);
}
