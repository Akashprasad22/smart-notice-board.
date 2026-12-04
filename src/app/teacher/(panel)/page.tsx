import { sortForAdmin, type NoticeRow } from "@/lib/notices";
import { getTeacherContext, loadScreens } from "@/lib/server/teacher";
import { loadGoogleStatus } from "@/lib/server/google";
import { NoticeForm } from "./notice-form";
import { NoticeList } from "./notice-list";

// /api/google/... se wapas aane pe dikhne wale messages
const GOOGLE_MESSAGES: Record<string, { ok: boolean; text: string }> = {
  connected: { ok: true, text: "Google account connected! You can now add results from your Google Sheets." },
  cancelled: { ok: false, text: "Google connection was cancelled." },
  not_configured: { ok: false, text: "Google is not set up on the server yet (GOOGLE_CLIENT_ID / SECRET missing)." },
  not_allowed: { ok: false, text: "Only approved teachers can connect Google." },
  invalid_state: { ok: false, text: "The Google sign-in link expired. Please try “Connect Google” again." },
  token_failed: { ok: false, text: "Google sign-in failed. Please try again." },
  no_sheets_permission: {
    ok: false,
    text: "Please tick the “See all your Google Sheets” permission on Google's screen and try again.",
  },
  no_refresh_token: {
    ok: false,
    text: "Google did not give long-term access. Remove this app at myaccount.google.com/permissions, then connect again.",
  },
  missing_migration: { ok: false, text: "Database is not ready for Google. Please run migration 007 in Supabase." },
  save_failed: { ok: false, text: "Could not save the Google connection. Please try again." },
};

// /teacher — Dashboard: naya notice + saare notices
export default async function TeacherDashboard({
  searchParams,
}: {
  searchParams: Promise<{ google?: string; updated?: string; password?: string }>;
}) {
  const sp = await searchParams;
  const googleMsg = sp.password
    ? { ok: true, text: "Your password has been changed." }
    : sp.updated === "pending"
      ? { ok: true, text: "Notice updated and sent to the admin for approval." }
      : sp.updated
        ? { ok: true, text: "Notice updated! The TV display shows the changes automatically." }
        : GOOGLE_MESSAGES[sp.google ?? ""];

  // Login + approval check layout.tsx karta hai; yahan sirf user/role chahiye
  const { supabase, user, role } = await getTeacherContext();
  if (role !== "teacher" && role !== "admin") return null;

  const { data, error } = await supabase
    .from("notices")
    .select("*")
    .order("created_at", { ascending: false })
    .returns<NoticeRow[]>();
  const rows = data ? sortForAdmin(data) : []; // 📌 pinned sabse upar
  const [google, screens] = await Promise.all([loadGoogleStatus(supabase, user.id), loadScreens(supabase)]);

  // eslint-disable-next-line react-hooks/purity -- server component, har request pe ek baar chalta hai
  const now = Date.now();

  return (
    <main>
      {googleMsg && (
        <div className="mx-auto max-w-6xl px-6 pt-6">
          <p
            className={`rounded-xl px-4 py-3 text-sm ${googleMsg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}
          >
            {googleMsg.ok ? "✅" : "⚠️"} {googleMsg.text}
          </p>
        </div>
      )}

      <div className="mx-auto grid max-w-6xl gap-6 p-6 lg:grid-cols-[420px_1fr]">
        <NoticeForm google={google} screens={screens} />

        <section>
          <h2 className="mb-3 text-lg font-semibold">All Notices ({rows.length})</h2>
          {error && <p className="text-red-600">Could not load notices: {error.message}</p>}
          <NoticeList
            rows={rows}
            userId={user.id}
            isAdmin={role === "admin"}
            now={now}
            empty="No notices yet. Use the form to publish your first notice."
          />
        </section>
      </div>
    </main>
  );
}
