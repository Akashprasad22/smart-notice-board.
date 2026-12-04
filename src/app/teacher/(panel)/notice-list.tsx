import Link from "next/link";
import type { NoticeRow } from "@/lib/notices";
import { categoryThemes } from "@/lib/themes";
import { NoticeRowActions } from "./notice-actions";
import { MediaLink } from "./media-link";
import { ResultBadge } from "./result-badge";

function statusOf(n: NoticeRow, now: number) {
  if (n.status === "pending") return { label: "⏳ Waiting approval", cls: "bg-amber-100 text-amber-800" };
  if (n.status !== "live") return { label: "Draft", cls: "bg-slate-200 text-slate-700" };
  if (Date.parse(n.start_at) > now) return { label: "Scheduled", cls: "bg-amber-100 text-amber-800" };
  if (n.end_at && Date.parse(n.end_at) <= now) return { label: "Expired", cls: "bg-slate-200 text-slate-500" };
  return { label: "● Live", cls: "bg-emerald-100 text-emerald-800" };
}

function eventDateLabel(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

// Notices ki list — Dashboard aur Events dono yahi use karte hain
export function NoticeList({
  rows,
  userId,
  isAdmin,
  now,
  empty,
}: {
  rows: NoticeRow[];
  userId: string;
  isAdmin: boolean;
  now: number;
  empty: string;
}) {
  if (rows.length === 0) return <p className="rounded-xl bg-white p-6 text-slate-500">{empty}</p>;

  return (
    <ul className="space-y-3">
      {rows.map((n) => {
        const t = categoryThemes[n.category] ?? categoryThemes.general;
        const s = statusOf(n, now);
        const canEdit = isAdmin || n.created_by === userId;
        return (
          <li
            key={n.id}
            className={`flex items-start gap-4 rounded-xl bg-white p-4 shadow-sm ${n.pinned ? "ring-2 ring-amber-300" : ""}`}
          >
            <span className="text-3xl">{t.icon}</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {n.pinned && (
                  <span className="mr-1" title="Pinned">
                    📌
                  </span>
                )}
                {n.title}
                {n.priority === "high" && <span className="ml-2 text-xs text-red-600">● HIGH</span>}
              </p>
              {n.subtitle && <p className="text-sm text-slate-500">{n.subtitle}</p>}
              <p className="mt-1 text-xs text-slate-400">
                {t.label}
                {n.event_date && ` · 📅 ${eventDateLabel(n.event_date)}`}
                {n.venue && ` · 📍 ${n.venue}`}
                {n.end_at && ` · till ${new Date(n.end_at).toLocaleString("en-IN")}`}
              </p>
              {n.media_url && n.media_kind && <MediaLink kind={n.media_kind} url={n.media_url} name={n.media_name} />}
              {n.result_data && (
                <ResultBadge
                  noticeId={n.id}
                  rows={n.result_data.rows.length}
                  fetchedAt={n.result_fetched_at ?? null}
                  canRefresh={canEdit}
                />
              )}
            </div>
            <div className="flex flex-col items-end gap-2">
              <span className={`rounded-full px-3 py-1 text-xs ${s.cls}`}>{s.label}</span>
              {canEdit && (
                <div className="flex flex-col items-end gap-1">
                  <Link
                    href={`/teacher/notices/${n.id}/edit`}
                    className="rounded-md border border-indigo-200 px-2 py-1 text-xs text-indigo-700 hover:bg-indigo-50"
                  >
                    ✏️ Edit
                  </Link>
                  <NoticeRowActions id={n.id} status={n.status} pinned={Boolean(n.pinned)} />
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
