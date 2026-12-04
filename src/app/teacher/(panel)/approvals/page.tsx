import Link from "next/link";
import type { NoticeRow } from "@/lib/notices";
import { categoryThemes } from "@/lib/themes";
import { requireAdmin } from "@/lib/server/teacher";
import { DEFAULT_SCHOOL, type SchoolSettings } from "@/lib/school";
import { PageTitle, card } from "../admin-ui";
import { MediaLink } from "../media-link";
import { ReviewButtons } from "./review-buttons";

// /teacher/approvals — ✅ teachers ke notices TV pe jaane se pehle admin check kare
export default async function ApprovalsPage() {
  const { supabase, schoolId } = await requireAdmin();

  const [{ data: rows }, { data: settings }, { data: people }] = await Promise.all([
    supabase.from("notices").select("*").eq("status", "pending").order("created_at").returns<NoticeRow[]>(),
    supabase.from("school_settings").select("*").eq("school_id", schoolId).maybeSingle<SchoolSettings>(),
    supabase.from("profiles").select("id, full_name, email"),
  ]);
  const on = (settings ?? DEFAULT_SCHOOL).require_approval;
  const nameOf = (id: string | null) => {
    const p = people?.find((x) => x.id === id);
    return p?.full_name ?? p?.email ?? "Teacher";
  };

  return (
    <main className="mx-auto max-w-4xl p-6">
      <PageTitle
        icon="✅"
        title="Notice Approvals"
        sub="When approval is ON, teachers' notices wait here and reach the TV only after you approve them."
      />

      <div className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 ${on ? "bg-emerald-50" : "bg-slate-200/60"}`}>
        <p className="text-sm">
          Approval is <b>{on ? "ON" : "OFF"}</b>
          {on ? " — teachers' notices need your approval." : " — teachers' notices go live immediately."}
        </p>
        <Link href="/teacher/settings#approval" className="text-sm font-medium text-indigo-600 hover:underline">
          Change in Settings →
        </Link>
      </div>

      {(rows ?? []).length === 0 ? (
        <p className={`${card} text-slate-500`}>🎉 Nothing is waiting for approval.</p>
      ) : (
        <ul className="space-y-3">
          {rows!.map((n) => {
            const t = categoryThemes[n.category] ?? categoryThemes.general;
            return (
              <li key={n.id} className={`${card} flex items-start gap-4`}>
                <span className="text-3xl">{t.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{n.title}</p>
                  {n.subtitle && <p className="text-sm text-slate-600">{n.subtitle}</p>}
                  <p className="mt-1 text-xs text-slate-500">
                    {t.label} · by <b>{nameOf(n.created_by)}</b> · {new Date(n.created_at).toLocaleString("en-IN")}
                  </p>
                  {n.highlights && n.highlights.length > 0 && (
                    <p className="mt-1 text-xs text-slate-500">✦ {n.highlights.join(" · ")}</p>
                  )}
                  {n.media_url && n.media_kind && <MediaLink kind={n.media_kind} url={n.media_url} name={n.media_name} />}
                  <Link href={`/teacher/notices/${n.id}/edit`} className="ml-2 text-xs text-indigo-600 hover:underline">
                    ✏️ Edit before approving
                  </Link>
                </div>
                <ReviewButtons id={n.id} />
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
