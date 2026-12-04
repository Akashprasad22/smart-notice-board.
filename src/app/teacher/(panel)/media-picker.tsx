"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  formatBytes,
  IMAGE_TYPES,
  MEDIA_BUCKET,
  mediaKindOf,
  PDF_TYPES,
  validateMediaFile,
  type MediaKind,
} from "@/lib/media";

// saved = notice mein pehle se lagi file (Edit) — browser ise kabhi delete nahi karta;
// badalne/hatane pe server "Save" ke baad purani file hatata hai
type Uploaded = { path: string; kind: MediaKind; name: string; size?: number; previewUrl?: string; saved?: boolean };

// Image/PDF chuno → turant Supabase Storage mein upload → hidden fields form ke saath jaate hain
// Publish ke baad parent naya `key` deta hai → ye component naye sire se (khaali) banta hai
export function MediaPicker({
  initial,
}: {
  initial?: { path: string; kind: MediaKind; name: string; url: string };
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploaded, setUploaded] = useState<Uploaded | null>(
    initial
      ? {
          path: initial.path,
          kind: initial.kind,
          name: initial.name,
          previewUrl: initial.kind === "image" ? initial.url : undefined,
          saved: true,
        }
      : null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(undefined);

    const problem = validateMediaFile(file);
    if (problem) {
      setError(problem);
      e.target.value = "";
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Please sign in again.");

      // Abhi-abhi upload ki (save nahi hui) file badli → wo hata do. Saved file server hatayega.
      if (uploaded && !uploaded.saved) await supabase.storage.from(MEDIA_BUCKET).remove([uploaded.path]);

      const kind = mediaKindOf(file.type)!;
      const ext = (file.name.split(".").pop() ?? (kind === "pdf" ? "pdf" : "jpg")).toLowerCase().slice(0, 5);
      const path = `${auth.user.id}/${crypto.randomUUID()}.${ext}`;

      const { error: upErr } = await supabase.storage
        .from(MEDIA_BUCKET)
        .upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
      if (upErr) throw new Error(upErr.message);

      if (uploaded?.previewUrl && !uploaded.saved) URL.revokeObjectURL(uploaded.previewUrl);
      setUploaded({
        path,
        kind,
        name: file.name,
        size: file.size,
        previewUrl: kind === "image" ? URL.createObjectURL(file) : undefined,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(
        /bucket|not found/i.test(msg)
          ? "File storage is not set up yet. Please ask the admin to run migration 004."
          : /row-level security|unauthorized|403/i.test(msg)
            ? "You are not allowed to upload files. Your account must be approved."
            : `Upload failed: ${msg}`,
      );
      e.target.value = "";
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!uploaded) return;
    setBusy(true);
    if (!uploaded.saved) {
      await createClient().storage.from(MEDIA_BUCKET).remove([uploaded.path]);
      if (uploaded.previewUrl) URL.revokeObjectURL(uploaded.previewUrl);
    }
    setUploaded(null);
    if (inputRef.current) inputRef.current.value = "";
    setBusy(false);
  }

  return (
    <div className="space-y-2">
      <span className="text-sm font-medium">Attach image or PDF (optional)</span>

      {/* Server ko sirf ye hidden fields jaate hain, file khud nahi */}
      <input type="hidden" name="media_path" value={uploaded?.path ?? ""} />
      <input type="hidden" name="media_kind" value={uploaded?.kind ?? ""} />
      <input type="hidden" name="media_name" value={uploaded?.name ?? ""} />

      {!uploaded && (
        <label
          className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center hover:border-indigo-400 hover:bg-indigo-50 ${busy ? "pointer-events-none opacity-60" : ""}`}
        >
          <span className="text-2xl">{busy ? "⏳" : "📎"}</span>
          <span className="text-sm font-medium text-slate-700">{busy ? "Uploading..." : "Click to choose a file"}</span>
          <span className="text-xs text-slate-400">Images (JPG, PNG, WEBP, GIF) up to 20 MB · PDF up to 30 MB</span>
          <input
            ref={inputRef}
            type="file"
            accept={[...IMAGE_TYPES, ...PDF_TYPES].join(",")}
            onChange={onPick}
            disabled={busy}
            className="sr-only"
          />
        </label>
      )}

      {uploaded && (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
          {uploaded.previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview (blob URL)
            <img src={uploaded.previewUrl} alt="" className="h-16 w-16 rounded-lg object-cover" />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-lg bg-red-100 text-3xl">📄</span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-800">{uploaded.name}</p>
            <p className="text-xs text-emerald-700">
              {uploaded.saved ? "✓ Attached" : "✓ Uploaded"} · {uploaded.kind === "pdf" ? "PDF" : "Image"}
              {uploaded.size !== undefined && ` · ${formatBytes(uploaded.size)}`}
            </p>
          </div>
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="rounded-md border border-red-200 bg-white px-2 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            Remove
          </button>
        </div>
      )}

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
