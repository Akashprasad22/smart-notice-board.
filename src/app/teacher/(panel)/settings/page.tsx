import { requireAdmin } from "@/lib/server/teacher";
import { DEFAULT_SCHOOL, SCHOOL_COLUMNS, type SchoolSettings } from "@/lib/school";
import { SettingsForm } from "./settings-form";

// Sirf admin: school ka naam, logo, details
export default async function SchoolSettingsPage() {
  const { supabase, schoolId } = await requireAdmin();

  const { data, error } = await supabase
    .from("school_settings")
    .select(SCHOOL_COLUMNS)
    .eq("school_id", schoolId)
    .maybeSingle<SchoolSettings>();

  return (
    <main>
      <div className="mx-auto max-w-2xl p-6">
        <h1 className="mb-4 text-xl font-bold">⚙️ School Settings</h1>
        {(error || !data) && (
          <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
            ⚠️ School settings table not found. Please run <b>migration 005</b> in Supabase, then refresh this page.
          </p>
        )}
        <SettingsForm
          initial={data ? { ...DEFAULT_SCHOOL, ...data } : DEFAULT_SCHOOL}
          tvEnabled={Boolean(data && "slide_seconds" in data)}
        />
      </div>
    </main>
  );
}
