"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { btnGhost, btnPrimary, card, inputCls } from "../admin-ui";

export type WorldNewsRow = {
  id: string;
  title: string;
  source: string;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
};

const COLUMNS = "id, title, source, is_active, expires_at, created_at";

function toLocalInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function isExpired(row: WorldNewsRow) {
  return Boolean(row.expires_at && new Date(row.expires_at).getTime() <= Date.now());
}

export function WorldNewsManager({ initial, disabled = false }: { initial: WorldNewsRow[]; disabled?: boolean }) {
  const [rows, setRows] = useState(initial);
  const [editing, setEditing] = useState<WorldNewsRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function save(formData: FormData) {
    setBusy(true);
    setError("");
    setMessage("");
    const values = {
      title: String(formData.get("title") ?? "").replace(/\s+/g, " ").trim(),
      source: String(formData.get("source") ?? "").replace(/\s+/g, " ").trim().slice(0, 60),
      expires_at: String(formData.get("expires_at") ?? "") ? new Date(String(formData.get("expires_at"))).toISOString() : null,
      is_active: true,
    };
    if (!values.title) {
      setError("Please enter a news headline.");
      setBusy(false);
      return;
    }
    const supabase = createClient();
    const result = editing
      ? await supabase.from("world_news").update(values).eq("id", editing.id).select(COLUMNS).single<WorldNewsRow>()
      : await supabase.from("world_news").insert(values).select(COLUMNS).single<WorldNewsRow>();
    if (result.error) {
      setError(result.error.message);
    } else if (result.data) {
      setRows((current) => [result.data!, ...current.filter((row) => row.id !== result.data!.id)]);
      setMessage(editing ? "World news updated." : "World news added to the TV ticker.");
      setEditing(null);
      (document.getElementById("world-news-form") as HTMLFormElement | null)?.reset();
    }
    setBusy(false);
  }

  async function toggle(row: WorldNewsRow) {
    setError("");
    const { error: updateError } = await createClient().from("world_news").update({ is_active: !row.is_active }).eq("id", row.id);
    if (updateError) setError(updateError.message);
    else setRows((current) => current.map((item) => (item.id === row.id ? { ...item, is_active: !item.is_active } : item)));
  }

  async function remove(row: WorldNewsRow) {
    if (!window.confirm(`Delete “${row.title}” from World News?`)) return;
    setError("");
    const { error: deleteError } = await createClient().from("world_news").delete().eq("id", row.id);
    if (deleteError) setError(deleteError.message);
    else setRows((current) => current.filter((item) => item.id !== row.id));
  }

  const liveCount = rows.filter((row) => row.is_active && !isExpired(row)).length;

  return (
    <div className="space-y-5">
      <form key={editing?.id ?? "new-world-news"} id="world-news-form" action={save} className={`${card} space-y-4`}>
        <h2 className="font-semibold">{editing ? "Edit world news" : "＋ Add world news"}</h2>
        <label className="block text-sm font-medium">Headline *
          <input name="title" required maxLength={300} defaultValue={editing?.title ?? ""} placeholder="India wins the series against Australia by 3–1" className={inputCls} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">Source (optional)
            <input name="source" maxLength={60} defaultValue={editing?.source ?? ""} placeholder="e.g. ABP News, Aaj Tak" className={inputCls} />
          </label>
          <label className="block text-sm font-medium">Remove from TV after (optional)
            <input name="expires_at" type="datetime-local" defaultValue={toLocalInput(editing?.expires_at ?? null)} className={inputCls} />
          </label>
        </div>
        <p className="text-xs text-slate-500">On the TV it shows as “Source: Headline”. Leave source empty to show only the headline.</p>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy || disabled} className={btnPrimary}>{busy ? "Saving…" : editing ? "Save changes" : "Add to TV ticker"}</button>
          {editing && <button type="button" onClick={() => setEditing(null)} className={btnGhost}>Cancel edit</button>}
        </div>
      </form>

      <section className={`${card} space-y-3`}>
        <h2 className="font-semibold">World news ({rows.length}) <span className="font-normal text-slate-500">· {liveCount} showing on TV</span></h2>
        {!rows.length ? (
          <p className="text-sm text-slate-500">No world news yet. Add a headline above — until then the TV ticker shows your school&apos;s ticker message.</p>
        ) : rows.map((row) => {
          const expired = isExpired(row);
          return (
            <article key={row.id} className="flex flex-wrap items-start gap-3 border-t pt-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{row.title}</h3>
                  {row.source && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{row.source}</span>}
                  <span className={`rounded-full px-2 py-0.5 text-xs ${expired ? "bg-amber-100 text-amber-800" : row.is_active ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"}`}>
                    {expired ? "Expired" : row.is_active ? "Live" : "Hidden"}
                  </span>
                </div>
                {row.expires_at && <p className="mt-1 text-xs text-slate-500">{expired ? "Expired" : "Expires"} {new Date(row.expires_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>}
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => { setEditing(row); setMessage(""); setError(""); window.scrollTo({ top: 0, behavior: "smooth" }); }} className={btnGhost}>Edit</button>
                <button type="button" onClick={() => void toggle(row)} className={btnGhost}>{row.is_active ? "Hide" : "Publish"}</button>
                <button type="button" onClick={() => void remove(row)} className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50">Delete</button>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
