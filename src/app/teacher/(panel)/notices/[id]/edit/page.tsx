import Link from "next/link";
import { notFound } from "next/navigation";
import type { NoticeRow } from "@/lib/notices";
import { getTeacherContext, loadScreens } from "@/lib/server/teacher";
import { loadGoogleStatus } from "@/lib/server/google";
import { NoticeForm } from "../../../notice-form";

// /teacher/notices/<id>/edit — pehle se bane notice ko badlo
export default async function EditNoticePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { supabase, user, role } = await getTeacherContext();
  const { data: notice } = await supabase.from("notices").select("*").eq("id", id).maybeSingle<NoticeRow>();
  if (!notice) notFound();

  const canEdit = role === "admin" || notice.created_by === user.id;
  const [google, screens] = await Promise.all([loadGoogleStatus(supabase, user.id), loadScreens(supabase)]);

  return (
    <main className="mx-auto max-w-2xl p-6">
      <Link href="/teacher" className="text-sm text-indigo-600 hover:underline">
        ← Back to notices
      </Link>
      <div className="mt-3">
        {canEdit ? (
          <NoticeForm google={google} screens={screens} initial={notice} title="✏️ Edit Notice" />
        ) : (
          <p className="rounded-xl bg-white p-6 text-slate-600 shadow-sm">
            🔒 You can only edit notices you created. Please ask the admin to change this notice.
          </p>
        )}
      </div>
    </main>
  );
}
