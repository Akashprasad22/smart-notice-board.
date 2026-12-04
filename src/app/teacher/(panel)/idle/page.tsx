import { requireAdmin, missingTable } from "@/lib/server/teacher";
import { NEWS_SOURCES, getNews } from "@/lib/server/idle";
import { pickDaily, type DailyRow } from "@/lib/daily-content";
import { MigrationNeeded, PageTitle, card } from "../admin-ui";
import {
  AddDailyForm,
  DeleteDailyButton,
  IdleSettingsForm,
  WeatherPlacePicker,
  type IdleSettings,
} from "./idle-ui";

const DEFAULTS: IdleSettings = {
  idle_thought: true,
  idle_fact: true,
  idle_weather: true,
  idle_news: true,
  idle_between_notices: false,
  builtin_content: true,
  news_sources: ["hindu", "toi", "express"],
  news_blocklist: null,
};

// /teacher/idle — 🌤️ jab notice na ho tab TV pe kya dikhe (sirf admin)
export default async function IdleScreenPage() {
  const { supabase, schoolId } = await requireAdmin();

  const [{ data: s }, { data: rows, error: rowsError }, news] = await Promise.all([
    supabase.from("school_settings").select("*").eq("school_id", schoolId).maybeSingle(),
    supabase
      .from("daily_content")
      .select("id, kind, text, author, show_on")
      .order("created_at", { ascending: false })
      .returns<DailyRow[]>(),
    getNews(3, schoolId).catch(() => []),
  ]);

  const ready = Boolean(s && "idle_thought" in s);
  const settings: IdleSettings = { ...DEFAULTS, ...(ready ? (s as Partial<IdleSettings>) : {}) };
  const now = new Date();
  const thought = pickDaily("thought", rows ?? [], settings.builtin_content, now);
  const fact = pickDaily("fact", rows ?? [], settings.builtin_content, now);
  const mine = rows ?? [];

  return (
    <main className="mx-auto max-w-4xl space-y-5 p-6">
      <PageTitle
        icon="🌤️"
        title="Idle Screen"
        sub="When no notice is on the TV, it automatically shows today's thought, a quick fact, weather and student news."
      />
      {(!ready || (rowsError && missingTable(rowsError.message, "daily_content"))) && <MigrationNeeded n="009" />}

      {/* Aaj TV pe kya dikhega */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className={`${card} bg-gradient-to-br from-indigo-50 to-white`}>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-500">💡 Today&apos;s thought</p>
          <p className="mt-2 text-lg font-semibold">“{thought?.text ?? "—"}”</p>
          {thought?.author && <p className="mt-1 text-sm text-slate-500">— {thought.author}</p>}
        </div>
        <div className={`${card} bg-gradient-to-br from-amber-50 to-white`}>
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-600">🧠 Today&apos;s quick fact</p>
          <p className="mt-2 text-lg font-semibold">{fact?.text ?? "—"}</p>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <IdleSettingsForm
          initial={settings}
          sources={Object.entries(NEWS_SOURCES).map(([key, v]) => ({ key, name: v.name }))}
        />
        <div className="space-y-5">
          <WeatherPlacePicker current={ready ? ((s?.weather_place as string | null) ?? null) : null} />
          <section className={card}>
            <h2 className="mb-2 font-semibold">📰 News on the TV right now</h2>
            {news.length === 0 ? (
              <p className="text-sm text-slate-500">No news loaded (check sources or internet).</p>
            ) : (
              <ul className="divide-y text-sm">
                {news.map((n) => (
                  <li key={n.link || n.title} className="py-2">
                    <p className="font-medium">{n.title}</p>
                    <p className="text-xs text-slate-400">{n.source}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <AddDailyForm />

      <section className={card}>
        <h2 className="mb-3 font-semibold">Your thoughts & facts ({mine.length})</h2>
        {mine.length === 0 ? (
          <p className="text-sm text-slate-500">Nothing added yet — the built-in list is being used.</p>
        ) : (
          <ul className="divide-y text-sm">
            {mine.map((r) => (
              <li key={r.id} className="flex items-start gap-3 py-2">
                <span className="text-lg">{r.kind === "thought" ? "💡" : "🧠"}</span>
                <span className="min-w-0 flex-1">
                  {r.text}
                  <span className="block text-xs text-slate-400">
                    {r.author && `— ${r.author} · `}
                    {r.show_on ? `Only on ${r.show_on}` : "In daily rotation"}
                  </span>
                </span>
                <DeleteDailyButton id={r.id} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
