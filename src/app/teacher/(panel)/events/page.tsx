import type { NoticeRow } from "@/lib/notices";
import { getTeacherContext, loadScreens } from "@/lib/server/teacher";
import { loadGoogleStatus } from "@/lib/server/google";
import { NoticeForm } from "../notice-form";
import { NoticeList } from "../notice-list";

const EVENT_CATEGORIES = ["event", "festival", "sports", "holiday"] as const;

// /teacher/events — school events ek jagah: aane wale pehle (date ke hisaab se), phir beete hue
export default async function EventsPage() {
  const { supabase, user, role } = await getTeacherContext();

  const { data, error } = await supabase
    .from("notices")
    .select("*")
    .in("category", EVENT_CATEGORIES)
    .order("event_date", { ascending: true, nullsFirst: false })
    .returns<NoticeRow[]>();

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); // YYYY-MM-DD
  const all = data ?? [];
  const upcoming = all.filter((n) => !n.event_date || n.event_date >= today);
  const past = all.filter((n) => n.event_date && n.event_date < today).reverse();
  const [google, screens] = await Promise.all([loadGoogleStatus(supabase, user.id), loadScreens(supabase)]);

  // eslint-disable-next-line react-hooks/purity -- server component, har request pe ek baar chalta hai
  const now = Date.now();

  return (
    <main className="mx-auto grid max-w-6xl gap-6 p-6 lg:grid-cols-[420px_1fr]">
      <NoticeForm google={google} screens={screens} defaultCategory="event" title="🎉 New Event" />

      <section className="space-y-6">
        {error && <p className="text-red-600">Could not load events: {error.message}</p>}
        <div>
          <h2 className="mb-3 text-lg font-semibold">📅 Upcoming Events ({upcoming.length})</h2>
          <NoticeList
            rows={upcoming}
            userId={user.id}
            isAdmin={role === "admin"}
            now={now}
            empty="No upcoming events. Use the form to add one (Sports Day, Annual Function, Diwali...)."
          />
        </div>
        {past.length > 0 && (
          <div>
            <h2 className="mb-3 text-lg font-semibold text-slate-500">🕘 Past Events ({past.length})</h2>
            <NoticeList rows={past} userId={user.id} isAdmin={role === "admin"} now={now} empty="" />
          </div>
        )}
      </section>
    </main>
  );
}
