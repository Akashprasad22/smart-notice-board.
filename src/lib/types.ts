import type { ResultData } from "./results";

// Ek notice ka structure. Baad mein yahi Supabase database table ban jayega.

export type NoticeCategory =
  | "event"
  | "festival"
  | "exam"
  | "holiday"
  | "result"
  | "sports"
  | "urgent"
  | "general";

export type NoticePriority = "low" | "normal" | "high";

export interface Notice {
  id: string;
  title: string;
  subtitle?: string;
  body?: string;
  category: NoticeCategory;
  priority: NoticePriority;
  date?: string; // Event ki date, e.g. "2026-12-15"
  venue?: string;
  highlights?: string[];
  imageUrl?: string;
  linkUrl?: string; // QR code ke liye (e.g. Google result link)
  mediaKind?: "image" | "pdf"; // Notice ke saath attach file
  mediaUrl?: string;
  pinned?: boolean; // 📌 TV pe sabse pehle
  result?: ResultData; // Google Sheet se result (TV pe table + QR)
  screenIds?: string[]; // 🖥️ sirf in TVs pe (khaali = saare)
  startAt: string; // Kab se dikhana hai
  endAt: string; // Kab tak dikhana hai (uske baad auto-hide); "" = hamesha
}
