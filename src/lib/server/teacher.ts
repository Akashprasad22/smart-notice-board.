// Teacher Panel ke har page/layout ke liye: login user + uska role
// React `cache` → ek hi request mein layout aur page dono call karein to bhi DB sirf ek baar
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type TeacherRole = "pending" | "teacher" | "admin" | "blocked";

export const getTeacherContext = cache(async () => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/teacher/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, school_id")
    .eq("id", auth.user.id)
    .maybeSingle<{ full_name: string | null; role: TeacherRole; school_id: string | null }>();

  return {
    supabase,
    user: auth.user,
    role: (profile?.role ?? "pending") as TeacherRole,
    /** Is admin ka school (migration 015) — school_settings / TV link isi se */
    schoolId: profile?.school_id ?? null,
    name: profile?.full_name ?? auth.user.email ?? "Teacher",
  };
});

/** Sirf admin ke pages */
export async function requireAdmin() {
  const ctx = await getTeacherContext();
  // School na ho (migration 015 nahi chala) → /teacher pe setup ka message dikhta hai
  if (ctx.role !== "admin" || !ctx.schoolId) redirect("/teacher");
  return { ...ctx, schoolId: ctx.schoolId };
}

/** Server actions ke liye: admin nahi to error (redirect nahi) */
export async function adminOrError() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please sign in again." } as const;
  const { data: me } = await supabase.from("profiles").select("role, school_id").eq("id", auth.user.id).maybeSingle();
  if (me?.role !== "admin") return { error: "Only admins can do this." } as const;
  if (!me.school_id) return { error: "Your school is not set up yet. Please run migration 015 in Supabase." } as const;
  return { supabase, userId: auth.user.id, schoolId: me.school_id as string } as const;
}

export type ScreenOption = { id: string; name: string };

/** Notice form ke liye TVs ki list (migration 008 na ho to null → option chhupa) */
export async function loadScreens(
  supabase: Awaited<ReturnType<typeof getTeacherContext>>["supabase"],
): Promise<ScreenOption[] | null> {
  const { data, error } = await supabase.from("screens").select("id, name").order("created_at");
  if (error) return null;
  return (data ?? []) as ScreenOption[];
}

/** Migration chala hai ya nahi — DB error se pehchano */
export function missingTable(message: string | undefined, table: string) {
  return Boolean(message && (message.includes(table) || /does not exist|schema cache/i.test(message)));
}
