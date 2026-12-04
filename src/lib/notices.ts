import type { Notice, NoticeCategory, NoticePriority } from "./types";
import type { ResultData } from "./results";

// Database ki row (snake_case) jaisi Supabase deta hai
export interface NoticeRow {
  id: string;
  title: string;
  subtitle: string | null;
  body: string | null;
  category: NoticeCategory;
  priority: NoticePriority;
  event_date: string | null;
  venue: string | null;
  highlights: string[] | null;
  image_url: string | null;
  link_url: string | null;
  media_kind: "image" | "pdf" | null;
  media_path: string | null;
  media_url: string | null;
  media_name: string | null;
  start_at: string;
  end_at: string | null;
  status: "draft" | "pending" | "live" | "archived";
  screen_ids?: string[] | null; // migration 008 — khaali = saare TVs
  created_by: string | null;
  created_at: string;
  pinned?: boolean | null; // migration 006 se pehle ye column nahi hota
  result_data?: ResultData | null; // migration 007 — Google Sheet ka snapshot
  result_fetched_at?: string | null;
  result_sheet_id?: string | null;
  result_tab?: string | null;
}

// Row → app ka Notice type
export function toNotice(row: NoticeRow): Notice {
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle ?? undefined,
    body: row.body ?? undefined,
    category: row.category,
    priority: row.priority,
    date: row.event_date ?? undefined,
    venue: row.venue ?? undefined,
    highlights: row.highlights?.length ? row.highlights : undefined,
    imageUrl: row.image_url ?? undefined,
    linkUrl: row.link_url ?? undefined,
    mediaKind: row.media_kind && row.media_url ? row.media_kind : undefined,
    mediaUrl: row.media_url ?? undefined,
    startAt: row.start_at,
    endAt: row.end_at ?? "",
    pinned: Boolean(row.pinned),
    result: row.result_data?.rows?.length ? row.result_data : undefined,
    screenIds: row.screen_ids?.length ? row.screen_ids : undefined,
  };
}

const PRIORITY_RANK = { high: 0, normal: 1, low: 2 } as const;

// TV pe dikhane ka order: 📌 pinned → High → Normal → Low; har group mein naya pehle
export function sortForDisplay(notices: Notice[]): Notice[] {
  return [...notices].sort(
    (a, b) =>
      Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
      PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
      b.startAt.localeCompare(a.startAt),
  );
}

// Admin list ka order: 📌 pinned upar, phir sabse naya
export function sortForAdmin(rows: NoticeRow[]): NoticeRow[] {
  return [...rows].sort(
    (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.created_at.localeCompare(a.created_at),
  );
}
