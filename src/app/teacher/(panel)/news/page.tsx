import { requireAdmin, missingTable } from "@/lib/server/teacher";
import { MigrationNeeded, PageTitle } from "../admin-ui";
import { SchoolNewsManager, type SchoolNewsRow } from "./school-news-manager";

export default async function NewsPage() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("school_news")
    .select("id, title, summary, category, is_active, expires_at, created_at")
    .order("created_at", { ascending: false })
    .returns<SchoolNewsRow[]>();

  return (
    <main className="mx-auto max-w-5xl space-y-5 p-6">
      <PageTitle icon="📰" title="School News" sub="Publish school updates, achievements, sports, exams and notices to the TV display." />
      {error && missingTable(error.message, "school_news") && <MigrationNeeded n="013_school_news.sql" />}
      {error && !missingTable(error.message, "school_news") && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-800">Could not load school news: {error.message}</p>}
      <SchoolNewsManager initial={data ?? []} disabled={Boolean(error)} />
    </main>
  );
}
