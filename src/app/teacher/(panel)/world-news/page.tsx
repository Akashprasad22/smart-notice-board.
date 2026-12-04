import { requireAdmin, missingTable } from "@/lib/server/teacher";
import { MigrationNeeded, PageTitle } from "../admin-ui";
import { WorldNewsManager, type WorldNewsRow } from "./world-news-manager";

// 🌍 World News — admin ki likhi news TV ke neeche wale ticker mein chalti hai
export default async function WorldNewsPage() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("world_news")
    .select("id, title, source, is_active, expires_at, created_at")
    .order("created_at", { ascending: false })
    .returns<WorldNewsRow[]>();

  return (
    <main className="mx-auto max-w-5xl space-y-5 p-6">
      <PageTitle icon="🌍" title="World News" sub="Headlines you add here scroll in the World News ticker at the bottom of the TV display." />
      {error && missingTable(error.message, "world_news") && <MigrationNeeded n="017_world_news.sql" />}
      {error && !missingTable(error.message, "world_news") && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-800">Could not load world news: {error.message}</p>}
      <WorldNewsManager initial={data ?? []} disabled={Boolean(error)} />
    </main>
  );
}
