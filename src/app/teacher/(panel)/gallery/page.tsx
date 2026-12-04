import { requireAdmin } from "@/lib/server/teacher";
import { PageTitle } from "../admin-ui";
import { GalleryManager } from "./gallery-manager";

export default async function GalleryPage() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("school_gallery")
    .select("id, title, media_path, media_url, created_at")
    .order("created_at", { ascending: false });

  return (
    <main className="mx-auto max-w-6xl space-y-5 p-6">
      <PageTitle icon="🖼️" title="Photo Gallery" sub="Upload and manage up to 20 photos and videos shown on the TV display." />
      {error && <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Gallery database is not ready. Run Supabase migration 012_school_gallery.sql, then reload this page.</p>}
      <GalleryManager initial={data ?? []} disabled={Boolean(error)} />
    </main>
  );
}
