import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getTeacherContext } from "@/lib/server/teacher";
import { logout } from "../login/actions";
import { AdminNav } from "./teacher-nav";

export const metadata: Metadata = {
  title: "Admin Panel · Smart Notice Board",
  robots: { index: false, follow: false },
};

// Admin Panel ka layout: login check + header/menu (TV Display se bilkul alag). Teacher panel ab nahi hai — sirf admin.
export default async function TeacherPanelLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-100 p-6">
        <p className="max-w-md rounded-xl bg-white p-6 shadow">
          ⚠️ Supabase key is not configured. Add <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> to{" "}
          <code>.env.local</code> and restart the server.
        </p>
      </main>
    );
  }

  const { role, name, schoolId } = await getTeacherContext();
  const isAdmin = role === "admin";
  // Har admin ka apna TV: /display?school=<uuid>
  const tvHref = schoolId ? `/display?school=${schoolId}` : "/display";

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="sticky top-0 z-30 border-b bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex items-center gap-4">
            <Link href="/teacher" className="text-lg font-bold whitespace-nowrap">
              🛡️ Admin Panel
            </Link>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <Link href={tvHref} target="_blank" className="text-indigo-600 hover:underline">
              📺 TV Display ↗
            </Link>
            <span className="hidden text-slate-500 md:inline">{name}</span>
            <form action={logout}>
              <button className="rounded-md border px-3 py-1 hover:bg-slate-50">Sign Out</button>
            </form>
          </div>
        </div>
        {isAdmin && (
          <div className="border-t bg-slate-50">
            <div className="mx-auto max-w-6xl px-6 py-2">
              <AdminNav />
            </div>
          </div>
        )}
      </header>

      {isAdmin && schoolId ? (
        children
      ) : isAdmin ? (
        // Admin hai par school nahi bana — migration 015 baaki hai
        <div className="mx-auto mt-16 max-w-xl rounded-2xl bg-white p-8 text-center shadow-sm">
          <div className="text-5xl">🛠️</div>
          <h2 className="mt-4 text-xl font-semibold">School setup pending</h2>
          <p className="mt-2 text-slate-600">
            Your admin account is ready, but your school has not been created yet. Please run migration 015 in Supabase, then reload.
          </p>
        </div>
      ) : role === "blocked" ? (
        // Admin ne account band kar diya
        <div className="mx-auto mt-16 max-w-xl rounded-2xl bg-white p-8 text-center shadow-sm">
          <div className="text-5xl">🚫</div>
          <h2 className="mt-4 text-xl font-semibold">Account disabled</h2>
          <p className="mt-2 text-slate-600">Your account has been disabled by the school admin.</p>
        </div>
      ) : (
        // Admin nahi hai → koi bhi panel page nahi khulega
        <div className="mx-auto mt-16 max-w-xl rounded-2xl bg-white p-8 text-center shadow-sm">
          <div className="text-5xl">🔒</div>
          <h2 className="mt-4 text-xl font-semibold">No admin access</h2>
          <p className="mt-2 text-slate-600">
            This account does not have admin access. Sign out and sign up again with a verified email, or contact the school administrator.
          </p>
        </div>
      )}
    </div>
  );
}
