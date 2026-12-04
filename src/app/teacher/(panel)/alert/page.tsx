import { requireAdmin, missingTable } from "@/lib/server/teacher";
import { MigrationNeeded, PageTitle, card } from "../admin-ui";
import { AlertForm, EndAlertButton } from "./alert-form";

type AlertRow = {
  id: string;
  title: string;
  message: string | null;
  active: boolean;
  created_at: string;
  ended_at: string | null;
};

// /teacher/alert — 🚨 Emergency Alert (sirf admin)
export default async function AlertPage() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("emergency_alerts")
    .select("id, title, message, active, created_at, ended_at")
    .order("created_at", { ascending: false })
    .limit(10)
    .returns<AlertRow[]>();

  const active = data?.find((a) => a.active);
  const history = (data ?? []).filter((a) => !a.active);

  return (
    <main className="mx-auto max-w-3xl p-6">
      <PageTitle
        icon="🚨"
        title="Emergency Alert"
        sub="Shows a full-screen red alert on every TV immediately, until you end it."
      />
      {error && missingTable(error.message, "emergency_alerts") && <MigrationNeeded n="008" />}

      {active && (
        <div className="mb-6 rounded-2xl bg-red-600 p-6 text-white shadow-lg">
          <p className="text-xs font-bold uppercase tracking-widest opacity-80">● Live on all TVs</p>
          <p className="mt-2 text-2xl font-bold">{active.title}</p>
          {active.message && <p className="mt-1 opacity-90">{active.message}</p>}
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="text-sm opacity-80">Started {new Date(active.created_at).toLocaleString("en-IN")}</span>
            <EndAlertButton id={active.id} />
          </div>
        </div>
      )}

      <AlertForm />

      {history.length > 0 && (
        <section className={`${card} mt-6`}>
          <h2 className="mb-3 font-semibold">Recent alerts</h2>
          <ul className="divide-y text-sm">
            {history.map((a) => (
              <li key={a.id} className="py-2">
                <p className="font-medium">{a.title}</p>
                <p className="text-xs text-slate-500">
                  {new Date(a.created_at).toLocaleString("en-IN")}
                  {a.ended_at && ` → ${new Date(a.ended_at).toLocaleString("en-IN")}`}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
