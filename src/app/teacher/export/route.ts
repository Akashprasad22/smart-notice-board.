import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// /teacher/export?type=notices|teachers|activity — 📦 CSV backup (sirf admin)

function csv(rows: Record<string, unknown>[], columns: string[]) {
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : Array.isArray(v) ? v.join("; ") : String(v);
    // Excel formula injection se bachao (=, +, -, @ se shuru hone wali value)
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))].join("\r\n");
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.redirect(new URL("/teacher/login", request.url));
  const { data: me } = await supabase.from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
  if (me?.role !== "admin") return new NextResponse("Only admins can export data.", { status: 403 });

  const type = request.nextUrl.searchParams.get("type") ?? "notices";
  let body: string;

  if (type === "teachers") {
    const { data } = await supabase.from("profiles").select("*").order("created_at");
    body = csv(data ?? [], ["full_name", "email", "role", "department", "created_at"]);
  } else if (type === "activity") {
    const { data } = await supabase.from("activity_log").select("*").order("created_at", { ascending: false }).limit(5000);
    body = csv(data ?? [], ["created_at", "actor_name", "action", "entity", "summary"]);
  } else {
    const [{ data: notices }, { data: people }] = await Promise.all([
      supabase.from("notices").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("id, full_name, email"),
    ]);
    const nameOf = new Map((people ?? []).map((p) => [p.id, p.full_name ?? p.email]));
    const rows = (notices ?? []).map((n) => ({ ...n, created_by_name: nameOf.get(n.created_by) ?? "" }));
    body = csv(rows, [
      "title",
      "subtitle",
      "category",
      "priority",
      "status",
      "event_date",
      "venue",
      "highlights",
      "start_at",
      "end_at",
      "media_name",
      "media_url",
      "link_url",
      "created_by_name",
      "created_at",
    ]);
  }

  const date = new Date().toISOString().slice(0, 10);
  // ﻿ → Excel Hindi/emoji sahi dikhaye
  return new NextResponse("﻿" + body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="notice-board-${type}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
