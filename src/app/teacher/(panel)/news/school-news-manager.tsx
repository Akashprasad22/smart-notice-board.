"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { btnGhost, btnPrimary, card, inputCls } from "../admin-ui";

export type SchoolNewsRow = {
  id: string;
  title: string;
  summary: string;
  category: string;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
};

const CATEGORIES = ["School Update", "Sports", "Achievement", "Exam", "Event", "Notice"];

function toLocalInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function SchoolNewsManager({ initial, disabled = false }: { initial: SchoolNewsRow[]; disabled?: boolean }) {
  const [rows, setRows] = useState(initial);
  const [editing, setEditing] = useState<SchoolNewsRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function save(formData: FormData) {
    setBusy(true);
    setError("");
    setMessage("");
    const values = {
      title: String(formData.get("title") ?? "").trim(),
      summary: String(formData.get("summary") ?? "").trim(),
      category: String(formData.get("category") ?? "School Update"),
      expires_at: String(formData.get("expires_at") ?? "")
        ? new Date(String(formData.get("expires_at"))).toISOString()
        : null,
      is_active: true,
    };
    if (!values.title) {
      setError("Please enter a news headline.");
      setBusy(false);
      return;
    }
    const supabase = createClient();
    const result = editing
      ? await supabase.from("school_news").update(values).eq("id", editing.id).select("id, title, summary, category, is_active, expires_at, created_at").single<SchoolNewsRow>()
      : await supabase.from("school_news").insert(values).select("id, title, summary, category, is_active, expires_at, created_at").single<SchoolNewsRow>();
    if (result.error) {
      setError(result.error.message);
    } else if (result.data) {
      setRows((current) => [result.data!, ...current.filter((row) => row.id !== result.data!.id)]);
      setEditing(null);
      setMessage(editing ? "School news updated." : "School news published to the TV.");
      (document.getElementById("school-news-form") as HTMLFormElement | null)?.reset();
    }
    setBusy(false);
  }

  async function toggle(row: SchoolNewsRow) {
    const supabase = createClient();
    const { error: updateError } = await supabase.from("school_news").update({ is_active: !row.is_active }).eq("id", row.id);
    if (updateError) setError(updateError.message);
    else setRows((current) => current.map((item) => item.id === row.id ? { ...item, is_active: !item.is_active } : item));
  }

  async function remove(row: SchoolNewsRow) {
    if (!window.confirm(`Delete “${row.title}” from School News?`)) return;
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("school_news").delete().eq("id", row.id);
    if (deleteError) setError(deleteError.message);
    else setRows((current) => current.filter((item) => item.id !== row.id));
  }

  return (
    <div className="space-y-5">
      <form key={editing?.id ?? "new-school-news"} id="school-news-form" action={save} className={`${card} space-y-4`}>
        <h2 className="font-semibold">{editing ? "Edit school news" : "＋ Add school news"}</h2>
        <label className="block text-sm font-medium">Headline *
          <input name="title" required maxLength={220} defaultValue={editing?.title ?? ""} placeholder="Students win the inter-school science competition" className={inputCls} />
        </label>
        <label className="block text-sm font-medium">Details
          <textarea name="summary" maxLength={600} rows={3} defaultValue={editing?.summary ?? ""} placeholder="Add a short school-related update for students and staff." className={inputCls} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">Category
            <select name="category" defaultValue={editing?.category ?? "School Update"} className={inputCls}>
              {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">Remove from TV after (optional)
            <input name="expires_at" type="datetime-local" defaultValue={toLocalInput(editing?.expires_at ?? null)} className={inputCls} />
          </label>
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy || disabled} className={btnPrimary}>{busy ? "Saving…" : editing ? "Save changes" : "Publish to TV"}</button>
          {editing && <button type="button" onClick={() => setEditing(null)} className={btnGhost}>Cancel edit</button>}
        </div>
      </form>

      <section className={`${card} space-y-3`}>
        <h2 className="font-semibold">School news ({rows.length})</h2>
        {!rows.length ? <p className="text-sm text-slate-500">No school news yet. Add a school-related update above.</p> : rows.map((row) => (
          <article key={row.id} className="flex flex-wrap items-start gap-3 border-t pt-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{row.title}</h3><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{row.category}</span><span className={`rounded-full px-2 py-0.5 text-xs ${row.is_active ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"}`}>{row.is_active ? "Live" : "Hidden"}</span></div>
              {row.summary && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{row.summary}</p>}
              {row.expires_at && <p className="mt-1 text-xs text-slate-500">Expires {new Date(row.expires_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => { setEditing(row); setMessage(""); setError(""); window.scrollTo({ top: 0, behavior: "smooth" }); }} className={btnGhost}>Edit</button>
              <button type="button" onClick={() => void toggle(row)} className={btnGhost}>{row.is_active ? "Hide" : "Publish"}</button>
              <button type="button" onClick={() => void remove(row)} className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50">Delete</button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
