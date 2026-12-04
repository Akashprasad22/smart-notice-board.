import Link from "next/link";
import { requireAdmin } from "@/lib/server/teacher";
import { categoryThemes } from "@/lib/themes";
import type { NoticeCategory } from "@/lib/types";
import { PageTitle, card } from "../admin-ui";

type Row = {
  id: string;
  title: string;
  status: string;
  category: NoticeCategory;
  start_at: string;
  end_at: string | null;
  created_at: string;
};

function Stat({ label, value, tone, href }: { label: string; value: number | string; tone: string; href?: string }) {
  const body = (
    <div className={`${card} h-full`}>
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-3xl font-bold ${tone}`}>{value}</p>
    </div>
  );
  return href ? (
    <Link href={href} className="block transition hover:-translate-y-0.5">
      {body}
    </Link>
  ) : (
    body
  );
}

// /teacher/overview — 📊 ek nazar mein poora system (sirf admin)
export default async function OverviewPage() {
  const { supabase } = await requireAdmin();

  const [notices, teachers, screens, alert] = await Promise.all([
    supabase.from("notices").select("id, title, status, category, start_at, end_at, created_at").returns<Row[]>(),
    supabase.from("profiles").select("role"),
    supabase.from("screens").select("last_seen_at"),
    supabase.from("emergency_alerts").select("title").eq("active", true).maybeSingle(),
  ]);

  // eslint-disable-next-line react-hooks/purity -- server component, har request pe ek baar chalta hai
  const now = Date.now();
  const rows = notices.data ?? [];
  const isLive = (n: Row) =>
    n.status === "live" && Date.parse(n.start_at) <= now && (!n.end_at || Date.parse(n.end_at) > now);
  const live = rows.filter(isLive);
  const scheduled = rows.filter((n) => n.status === "live" && Date.parse(n.start_at) > now);
  const expired = rows.filter((n) => n.status === "live" && n.end_at && Date.parse(n.end_at) <= now);
  const drafts = rows.filter((n) => n.status === "draft");
  const pending = rows.filter((n) => n.status === "pending");

  const today = new Date(now).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const dayOf = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const createdToday = rows.filter((n) => dayOf(n.created_at) === today).length;
  const expiringToday = live.filter((n) => n.end_at && dayOf(n.end_at) === today);

  const roles = (teachers.data ?? []).map((p) => p.role as string);
  const pendingTeachers = roles.filter((r) => r === "pending").length;
  const activeTeachers = roles.filter((r) => r === "teacher" || r === "admin").length;

  const screenRows = screens.data ?? [];
  const online = screenRows.filter((s) => s.last_seen_at && now - Date.parse(s.last_seen_at) < 3 * 60_000).length;

  // Category-wise live notices
  const byCategory = Object.entries(
    live.reduce<Record<string, number>>((acc, n) => ((acc[n.category] = (acc[n.category] ?? 0) + 1), acc), {}),
  ).sort((a, b) => b[1] - a[1]);

  return (
    <main className="mx-auto max-w-6xl p-6">
      <PageTitle icon="📊" title="Overview" sub="Everything happening on your notice board, at a glance." />

      {alert.data && (
        <Link href="/teacher/alert" className="mb-5 block rounded-2xl bg-red-600 px-5 py-4 font-semibold text-white">
          🚨 Emergency alert is live on all TVs: “{alert.data.title}” — click to manage
        </Link>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="● Live on TV now" value={live.length} tone="text-emerald-600" href="/teacher" />
        <Stat label="⏳ Waiting for approval" value={pending.length} tone="text-amber-600" href="/teacher/approvals" />
        <Stat label="🗓️ Scheduled" value={scheduled.length} tone="text-sky-600" href="/teacher" />
        <Stat label="📝 Drafts" value={drafts.length} tone="text-slate-700" href="/teacher" />
        <Stat label="⌛ Expired" value={expired.length} tone="text-slate-400" href="/teacher/storage" />
        <Stat label="✍️ Posted today" value={createdToday} tone="text-indigo-600" />
        <Stat
          label="👥 Teachers (pending)"
          value={`${activeTeachers}${pendingTeachers ? ` (${pendingTeachers})` : ""}`}
          tone={pendingTeachers ? "text-amber-600" : "text-slate-700"}
          href="/teacher/teachers"
        />
        <Stat
          label="🖥️ TV screens online"
          value={screens.error ? "—" : `${online} / ${screenRows.length}`}
          tone={screenRows.length && online < screenRows.length ? "text-red-600" : "text-emerald-600"}
          href="/teacher/screens"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2 className="mb-3 font-semibold">⌛ Expiring today</h2>
          {expiringToday.length === 0 ? (
            <p className="text-sm text-slate-500">No live notice expires today.</p>
          ) : (
            <ul className="divide-y text-sm">
              {expiringToday.map((n) => (
                <li key={n.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="truncate">
                    {categoryThemes[n.category]?.icon} {n.title}
                  </span>
                  <span className="shrink-0 text-xs text-slate-500">
                    {new Date(n.end_at!).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card}>
          <h2 className="mb-3 font-semibold">📂 Live notices by category</h2>
          {byCategory.length === 0 ? (
            <p className="text-sm text-slate-500">Nothing is live right now.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {byCategory.map(([cat, count]) => (
                <li key={cat} className="flex items-center gap-3">
                  <span className="w-32 shrink-0">
                    {categoryThemes[cat as NoticeCategory]?.icon} {categoryThemes[cat as NoticeCategory]?.label ?? cat}
                  </span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <span
                      className="block h-full rounded-full bg-indigo-500"
                      style={{ width: `${(count / live.length) * 100}%` }}
                    />
                  </span>
                  <span className="w-6 text-right font-medium">{count}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
