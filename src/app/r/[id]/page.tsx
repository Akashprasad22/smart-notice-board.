import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { sampleNotices } from "@/lib/sample-notices";
import type { ResultData } from "@/lib/results";
import { DEFAULT_SCHOOL, SCHOOL_COLUMNS, type SchoolSettings } from "@/lib/school";
import { ResultSearch } from "./result-search";

// Result page search engines mein na aaye
export const metadata: Metadata = { title: "Result", robots: { index: false, follow: false } };

type Loaded = { title: string; subtitle: string | null; result: ResultData; fetchedAt: string | null };

async function load(id: string): Promise<{ notice: Loaded | null; school: SchoolSettings }> {
  // /display?demo=1 ke QR ke liye demo result
  if (id.startsWith("demo-")) {
    const n = sampleNotices.find((s) => s.id === id);
    return {
      notice: n?.result ? { title: n.title, subtitle: n.subtitle ?? null, result: n.result, fetchedAt: null } : null,
      school: DEFAULT_SCHOOL,
    };
  }
  if (!isSupabaseConfigured || !/^[0-9a-f-]{36}$/i.test(id)) return { notice: null, school: DEFAULT_SCHOOL };

  const supabase = await createClient();
  // RLS: sirf LIVE aur abhi-valid notice hi milega (hide/expire hone pe page band)
  const { data: n } = await supabase
    .from("notices")
    .select("title, subtitle, result_data, result_fetched_at, school_id")
    .eq("id", id)
    .maybeSingle();
  // Notice jis school ka hai, usi ka naam/logo
  const { data: s } = n?.school_id
    ? await supabase.from("school_settings").select(SCHOOL_COLUMNS).eq("school_id", n.school_id).maybeSingle<SchoolSettings>()
    : { data: null };
  const school = s ? { ...DEFAULT_SCHOOL, ...s } : DEFAULT_SCHOOL;
  if (!n?.result_data) return { notice: null, school };
  return {
    notice: {
      title: n.title,
      subtitle: n.subtitle,
      result: n.result_data as ResultData,
      fetchedAt: n.result_fetched_at,
    },
    school,
  };
}

export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { notice, school } = await load(id);

  return (
    <main className="min-h-screen bg-slate-100 text-slate-900">
      <header className="bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-5 text-white">
        <div className="mx-auto max-w-3xl">
          <p className="text-sm opacity-90">🏫 {school.school_name}</p>
          <h1 className="mt-1 text-2xl font-bold">🏆 {notice?.title ?? "Result"}</h1>
          {notice?.subtitle && <p className="mt-1 text-sm opacity-90">{notice.subtitle}</p>}
        </div>
      </header>

      <div className="mx-auto max-w-3xl p-4">
        {notice ? (
          <ResultSearch result={notice.result} fetchedAt={notice.fetchedAt} />
        ) : (
          <div className="mt-10 rounded-2xl bg-white p-8 text-center shadow-sm">
            <p className="text-5xl">📭</p>
            <p className="mt-3 text-lg font-semibold">This result is not available.</p>
            <p className="mt-1 text-sm text-slate-500">It may have been removed from the notice board.</p>
          </div>
        )}
      </div>
    </main>
  );
}
