import Link from "next/link";
import { requireAdmin, missingTable } from "@/lib/server/teacher";
import { MigrationNeeded, PageTitle, card } from "../admin-ui";

type LogRow = {
  id: number;
  actor_name: string | null;
  action: string;
  entity: string;
  summary: string | null;
  created_at: string;
};

const FILTERS: { key: string; label: string }[] = [
  { key: "", label: "All" },
  { key: "notice", label: "📋 Notices" },
  { key: "teacher", label: "👥 Teachers" },
  { key: "alert", label: "🚨 Alerts" },
  { key: "screens", label: "🖥️ Screens" },
  { key: "calendar_events", label: "📅 Calendar" },
  { key: "settings", label: "⚙️ Settings" },
];

const ACTION_STYLE: Record<string, string> = {
  created: "bg-emerald-100 text-emerald-800",
  edited: "bg-sky-100 text-sky-800",
  deleted: "bg-red-100 text-red-700",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-amber-100 text-amber-800",
  "alert started": "bg-red-600 text-white",
  "alert ended": "bg-slate-200 text-slate-700",
};

// /teacher/activity — 📝 kisne kya kab kiya (database triggers likhte hain, koi mita nahi sakta)
export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { supabase } = await requireAdmin();
  const type = (await searchParams).type ?? "";

  let query = supabase
    .from("activity_log")
    .select("id, actor_name, action, entity, summary, created_at")
    .order("created_at", { ascending: false })
    .limit(300);
  if (FILTERS.some((f) => f.key === type && type)) query = query.eq("entity", type);
  const { data, error } = await query.returns<LogRow[]>();

  return (
    <main className="mx-auto max-w-4xl p-6">
      <PageTitle icon="📝" title="Activity Log" sub="Who created, edited, approved or deleted what — and when." />
      {error && missingTable(error.message, "activity_log") && <MigrationNeeded n="008" />}

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key ? `/teacher/activity?type=${f.key}` : "/teacher/activity"}
            className={`rounded-full px-3 py-1 text-sm ${
              type === f.key ? "bg-slate-900 text-white" : "bg-white text-slate-600 shadow-sm hover:bg-slate-50"
            }`}
          >
            {f.label}
          </Link>
        ))}
      </div>

      <section className={card}>
        {(data ?? []).length === 0 ? (
          <p className="text-sm text-slate-500">No activity yet.</p>
        ) : (
          <ul className="divide-y">
            {data!.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 py-3 text-sm">
                <span className="w-36 shrink-0 text-xs text-slate-500">
                  {new Date(r.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                </span>
                <span className="min-w-0 flex-1">
                  <b>{r.actor_name ?? "Someone"}</b>{" "}
                  <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${ACTION_STYLE[r.action] ?? "bg-slate-100 text-slate-700"}`}>
                    {r.action}
                  </span>{" "}
                  <span className="text-slate-500">{r.entity.replace("_events", "").replace("_", " ")}</span>
                  {r.summary && <span className="block truncate text-slate-700">{r.summary}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="mt-3 text-xs text-slate-400">Showing the latest 300 entries.</p>
    </main>
  );
}
