import { requireAdmin } from "@/lib/server/teacher";
import { formatBytes } from "@/lib/media";
import { MigrationNeeded, PageTitle, card } from "../admin-ui";
import { findUnused, listAllFiles, usedPaths } from "@/lib/server/storage";
import { CleanupPanel } from "./cleanup-buttons";

const FREE_PLAN_BYTES = 1024 * 1024 * 1024; // Supabase free plan: 1 GB storage

// /teacher/storage — 🧹 storage kitna bhara, safai, backup (sirf admin)
export default async function StoragePage() {
  const { supabase } = await requireAdmin();
  // eslint-disable-next-line react-hooks/purity -- server component, har request pe ek baar chalta hai
  const now = Date.now();

  const [files, used, { count: expiredOld }] = await Promise.all([
    listAllFiles(supabase),
    usedPaths(supabase),
    supabase
      .from("notices")
      .select("id", { count: "exact", head: true })
      .not("end_at", "is", null)
      .lt("end_at", new Date(now - 30 * 86_400_000).toISOString()),
  ]);

  const total = files?.reduce((s, f) => s + f.size, 0) ?? 0;
  const unused = files ? findUnused(files, used, now) : null;
  const unusedBytes = unused?.reduce((s, f) => s + f.size, 0) ?? 0;
  const pct = Math.min(100, (total / FREE_PLAN_BYTES) * 100);

  return (
    <main className="mx-auto max-w-3xl space-y-5 p-6">
      <PageTitle icon="🧹" title="Storage & Backup" sub="See how much space files use, clean up old data and download a backup." />
      {files === null && <MigrationNeeded n="008" />}

      <section className={card}>
        <h2 className="font-semibold">💾 File storage</h2>
        <p className="mt-2 text-3xl font-bold">
          {formatBytes(total)} <span className="text-base font-normal text-slate-500">of 1 GB (free plan)</span>
        </p>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full ${pct > 80 ? "bg-red-500" : pct > 50 ? "bg-amber-500" : "bg-emerald-500"}`}
            style={{ width: `${Math.max(pct, 1)}%` }}
          />
        </div>
        <p className="mt-2 text-sm text-slate-500">
          {files?.length ?? 0} files · {unused?.length ?? 0} unused ({formatBytes(unusedBytes)})
        </p>
      </section>

      <CleanupPanel expiredOld={expiredOld ?? 0} unusedCount={unused ? unused.length : null} />

      <section className={card}>
        <h2 className="font-semibold">📦 Backup / Export</h2>
        <p className="mt-1 text-sm text-slate-500">
          Download all notices as a spreadsheet (opens in Excel / Google Sheets). Keep a copy every month.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href="/teacher/export?type=notices" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500">
            ⬇️ Notices (CSV)
          </a>
          <a href="/teacher/export?type=teachers" className="rounded-lg border px-4 py-2 text-sm hover:bg-slate-50">
            ⬇️ Teachers (CSV)
          </a>
          <a href="/teacher/export?type=activity" className="rounded-lg border px-4 py-2 text-sm hover:bg-slate-50">
            ⬇️ Activity log (CSV)
          </a>
        </div>
      </section>
    </main>
  );
}
