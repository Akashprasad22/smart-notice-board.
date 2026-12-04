import { requireAdmin, missingTable } from "@/lib/server/teacher";
import { MigrationNeeded, PageTitle, card } from "../admin-ui";
import { AddCalendarForm, DeleteCalendarButton } from "./calendar-ui";

type Item = { id: string; title: string; start_date: string; end_date: string | null; kind: string };

const ICON: Record<string, string> = { holiday: "🏖️", exam: "📝", event: "🎉", other: "📅" };

function fmt(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

// /teacher/calendar — 📅 saal bhar ki chhuttiyan / exams / events (sirf admin)
export default async function CalendarPage() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("calendar_events")
    .select("id, title, start_date, end_date, kind")
    .order("start_date")
    .returns<Item[]>();

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const all = data ?? [];
  const upcoming = all.filter((c) => (c.end_date ?? c.start_date) >= today);
  const past = all.filter((c) => (c.end_date ?? c.start_date) < today).reverse();

  // Mahine ke hisaab se group
  const byMonth = upcoming.reduce<Record<string, Item[]>>((acc, c) => {
    const [y, m] = c.start_date.split("-").map(Number);
    const key = new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    (acc[key] ??= []).push(c);
    return acc;
  }, {});

  return (
    <main className="mx-auto max-w-3xl space-y-5 p-6">
      <PageTitle
        icon="📅"
        title="School Calendar"
        sub="Add the year's holidays, exams and events once. The TV shows what's coming up automatically."
      />
      {error && missingTable(error.message, "calendar_events") && <MigrationNeeded n="008" />}

      <AddCalendarForm />

      <section className={card}>
        <h2 className="mb-3 font-semibold">Upcoming ({upcoming.length})</h2>
        {upcoming.length === 0 && <p className="text-sm text-slate-500">Nothing coming up. Add holidays above.</p>}
        {Object.entries(byMonth).map(([month, items]) => (
          <div key={month} className="mb-4">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">{month}</p>
            <ul className="divide-y">
              {items.map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-2 text-sm">
                  <span className="text-xl">{ICON[c.kind] ?? "📅"}</span>
                  <span className="min-w-0 flex-1">
                    <b>{c.title}</b>
                    <span className="block text-xs text-slate-500">
                      {fmt(c.start_date)}
                      {c.end_date && ` → ${fmt(c.end_date)}`}
                    </span>
                  </span>
                  <DeleteCalendarButton id={c.id} title={c.title} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {past.length > 0 && (
        <section className={`${card} opacity-70`}>
          <h2 className="mb-3 font-semibold text-slate-500">Past ({past.length})</h2>
          <ul className="divide-y text-sm">
            {past.slice(0, 20).map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2">
                <span>{ICON[c.kind] ?? "📅"}</span>
                <span className="min-w-0 flex-1">
                  {c.title} <span className="text-xs text-slate-400">· {fmt(c.start_date)}</span>
                </span>
                <DeleteCalendarButton id={c.id} title={c.title} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
