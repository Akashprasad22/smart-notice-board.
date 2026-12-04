import Link from "next/link";
import { requireAdmin } from "@/lib/server/teacher";
import { PageTitle } from "../admin-ui";
import { TeacherRow, type TeacherRowData } from "./teacher-row";

const FILTERS = [
  { key: "", label: "All" },
  { key: "pending", label: "⏳ Pending" },
  { key: "teacher", label: "Teachers" },
  { key: "admin", label: "Admins" },
  { key: "blocked", label: "🚫 Blocked" },
];

// /teacher/teachers — 👥 teachers: approve, details, role, block, password reset (sirf admin)
export default async function TeachersPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const { supabase, user } = await requireAdmin();
  const filter = (await searchParams).role ?? "";

  // "*" → department column (migration 008) na ho tab bhi chale
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false })
    .returns<TeacherRowData[]>();

  const people = data ?? [];
  const pendingCount = people.filter((p) => p.role === "pending").length;
  const shown = filter ? people.filter((p) => p.role === filter) : people;

  return (
    <main className="mx-auto max-w-3xl p-6">
      <PageTitle icon="👥" title="Teachers" sub="Approve new teachers, edit details, block access or send a password reset link." />

      {pendingCount > 0 && (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          ⏳ {pendingCount} new teacher(s) waiting for approval.
        </p>
      )}
      {error && <p className="text-red-600">Could not load teachers: {error.message}</p>}

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key ? `/teacher/teachers?role=${f.key}` : "/teacher/teachers"}
            className={`rounded-full px-3 py-1 text-sm ${
              filter === f.key ? "bg-slate-900 text-white" : "bg-white text-slate-600 shadow-sm hover:bg-slate-50"
            }`}
          >
            {f.label} ({f.key ? people.filter((p) => p.role === f.key).length : people.length})
          </Link>
        ))}
      </div>

      <ul className="space-y-3">
        {shown.map((p) => (
          <TeacherRow key={p.id} p={p} isSelf={p.id === user.id} />
        ))}
        {shown.length === 0 && <li className="rounded-xl bg-white p-6 text-slate-500">No one here.</li>}
      </ul>
    </main>
  );
}
