import { requireAdmin, missingTable } from "@/lib/server/teacher";
import { MigrationNeeded, PageTitle, card } from "../admin-ui";
import { AddScreenForm, ScreenRow } from "./screen-ui";
import { SplitScreenSection } from "./layout-picker";
import { isLayout, normalizeZones } from "@/lib/layouts";

type ScreenRowT = {
  id: string;
  name: string;
  location: string | null;
  last_seen_at: string | null;
  layout?: string | null;
  zones?: string[] | null;
};

// /teacher/screens — 🖥️ school ke saare TVs, online/offline, split-screen layout (sirf admin)
export default async function ScreensPage() {
  const { supabase, schoolId } = await requireAdmin();
  // "*" → layout/zones (migration 010) na hon tab bhi page chale
  const [{ data, error }, { data: settings }] = await Promise.all([
    supabase.from("screens").select("*").order("created_at").returns<ScreenRowT[]>(),
    supabase.from("school_settings").select("*").eq("school_id", schoolId).maybeSingle(),
  ]);
  const defaultLayout = isLayout(settings?.default_layout) ? settings.default_layout : "full";

  // eslint-disable-next-line react-hooks/purity -- server component, har request pe ek baar chalta hai
  const now = Date.now();
  const screens = data ?? [];
  const online = (s: ScreenRowT) => Boolean(s.last_seen_at && now - Date.parse(s.last_seen_at) < 3 * 60_000);
  const layoutEnabled = screens.length === 0 || "layout" in screens[0];

  return (
    <main className="mx-auto max-w-3xl p-6">
      <PageTitle
        icon="🖥️"
        title="TV Screens"
        sub="Register each TV, open its own link on that TV, choose a full or split-screen layout, and pick which notices appear on which TV."
      />
      {error && missingTable(error.message, "screens") && <MigrationNeeded n="008" />}
      {!error && !layoutEnabled && <MigrationNeeded n="010" />}

      <div className={`${card} mb-5 text-sm text-slate-600`}>
        <p className="mb-2">
          📺 <b>Your school&apos;s TV link:</b>{" "}
          <a href={`/display?school=${schoolId}`} target="_blank" className="break-all font-mono text-indigo-600 hover:underline">
            /display?school={schoolId}
          </a>
          <br />
          <span className="text-xs text-slate-500">Open this link on your TV. Every school has its own link, so only your notices appear on it.</span>
        </p>
        <p>
          <b>How it works:</b> a TV opened with your school link above shows <b>all</b> your notices in full screen. A TV
          opened with its own link (<code>/display?screen=…</code>) uses the <b>layout</b> you choose below — full screen
          or split into 2–3 parts (e.g. notices on the left, weather &amp; news on the right) — and reports 🟢 online here
          every minute.
        </p>
      </div>

      <SplitScreenSection
        initialLayout={defaultLayout}
        initialZones={normalizeZones(defaultLayout, settings?.default_zones)}
        enabled={Boolean(settings && "default_layout" in settings)}
        hasScreens={screens.length > 0}
      />

      <AddScreenForm />

      <ul className="mt-5 space-y-3">
        {screens.map((s) => (
          <ScreenRow key={s.id} s={s} online={online(s)} lastSeen={s.last_seen_at} layoutEnabled={layoutEnabled} />
        ))}
        {screens.length === 0 && !error && (
          <li className={`${card} text-slate-500`}>No screens yet. Add your first TV above.</li>
        )}
      </ul>
    </main>
  );
}
