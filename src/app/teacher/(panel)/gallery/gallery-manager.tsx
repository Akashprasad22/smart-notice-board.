"use client";

/* eslint-disable @next/next/no-img-element -- uploaded images are served by Supabase Storage */

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { IMAGE_MAX_BYTES, IMAGE_TYPES, MEDIA_BUCKET, VIDEO_MAX_BYTES, VIDEO_TYPES, formatBytes, isVideoPath } from "@/lib/media";
import { compressVideo } from "@/lib/video-compress";

type GalleryPhoto = { id: string; title: string; media_path: string; media_url: string; created_at: string };
const MAX_PHOTOS = 20;

export function GalleryManager({ initial, disabled = false }: { initial: GalleryPhoto[]; disabled?: boolean }) {
  const [photos, setPhotos] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  // ✏️ Rename: kaunsi photo edit ho rahi hai + naya naam
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [saving, setSaving] = useState(false);
  // 🎬 Bada video chhota ho raha hai — progress
  const [progress, setProgress] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Upload / video chhota hote waqt page band karne se pehle warning
  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  function startRename(photo: GalleryPhoto) {
    setError("");
    setMessage("");
    setEditingId(photo.id);
    setDraftTitle(photo.title);
  }

  function cancelRename() {
    setEditingId(null);
    setDraftTitle("");
  }

  async function saveRename(photo: GalleryPhoto) {
    const title = draftTitle.replace(/\s+/g, " ").trim();
    if (!title) {
      setError("Photo name cannot be empty.");
      return;
    }
    if (title.length > 160) {
      setError("Photo name must be 160 characters or fewer.");
      return;
    }
    if (title === photo.title) {
      cancelRename();
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    const result = await createClient()
      .from("school_gallery")
      .update({ title })
      .eq("id", photo.id)
      .select("id, title, media_path, media_url, created_at")
      .maybeSingle<GalleryPhoto>();
    setSaving(false);
    if (result.error || !result.data) {
      setError(result.error?.message ?? "Could not rename this photo. Please reload and try again.");
      return;
    }
    setPhotos((current) => current.map((item) => (item.id === photo.id ? result.data! : item)));
    setMessage("Photo name updated. The TV shows the new name automatically.");
    cancelRename();
  }

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError("");
    setMessage("");
    const selected = Array.from(files);
    if (selected.length > MAX_PHOTOS - photos.length) {
      setError(`You can add ${MAX_PHOTOS - photos.length} more item(s). The gallery limit is 20 photos and videos.`);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    for (const file of selected) {
      const isVideo = VIDEO_TYPES.includes(file.type);
      const isImage = IMAGE_TYPES.includes(file.type) && file.type !== "image/gif";
      if (!isVideo && !isImage) {
        setError(`${file.name}: choose a JPG, PNG, WEBP image or an MP4, WEBM, MOV video.`);
        return;
      }
      // Video ki koi size limit nahi — bada video apne aap chhota hoke upload hoga
      if (!file.size || (!isVideo && file.size > IMAGE_MAX_BYTES)) {
        setError(`${file.name}: ${file.size ? `image must be smaller than ${formatBytes(IMAGE_MAX_BYTES)}` : "the file is empty"}.`);
        return;
      }
    }
    if (!isSupabaseConfigured) {
      setError("Supabase is not configured. Add its project keys and reload.");
      return;
    }

    setBusy(true);
    const supabase = createClient();
    let added = 0;
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Please sign in again.");

      for (const file of selected) {
        let body: Blob = file;
        let contentType = file.type;
        let extension = (
          { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" } as Record<string, string>
        )[file.type];

        // 🎬 50 MB se bada video → browser mein 720p karke chhota karo
        if (VIDEO_TYPES.includes(file.type) && file.size > VIDEO_MAX_BYTES) {
          let target = VIDEO_MAX_BYTES * 0.8;
          for (let attempt = 1; attempt <= 2; attempt++) {
            const label = attempt === 1 ? "Compressing video" : "Compressing video more";
            setProgress(`${label} “${file.name}”… 0%`);
            const result = await compressVideo(file, {
              targetBytes: target,
              onProgress: (f) => setProgress(`${label} “${file.name}”… ${Math.round(f * 100)}% — keep this page open`),
            });
            body = result.blob;
            contentType = result.mime;
            extension = result.extension;
            if (body.size <= VIDEO_MAX_BYTES) break;
            target *= (VIDEO_MAX_BYTES * 0.8) / body.size;
          }
          if (body.size > VIDEO_MAX_BYTES) {
            throw new Error(`${file.name}: this video is too long to fit even after compressing. Please trim it into shorter parts (about 20 minutes or less).`);
          }
        }
        setProgress(`Uploading “${file.name}” (${formatBytes(body.size)})…`);

        const path = `${auth.user.id}/gallery/${crypto.randomUUID()}.${extension}`;
        const title = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 160) || "School event";
        const stored = await supabase.storage.from(MEDIA_BUCKET).upload(path, body, {
          cacheControl: "3600",
          contentType,
          upsert: false,
        });
        if (stored.error) {
          // Bucket mein video allow nahi (migration 016 baaki) → saaf message
          const needsMigration = VIDEO_TYPES.includes(file.type) && /mime|type|size|exceed/i.test(stored.error.message);
          throw new Error(needsMigration ? `${file.name}: video upload is not enabled yet. Run Supabase migration 016_gallery_videos.sql, then try again.` : `${file.name}: ${stored.error.message}`);
        }

        const mediaUrl = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
        const saved = await supabase
          .from("school_gallery")
          .insert({ title, media_path: path, media_url: mediaUrl })
          .select("id, title, media_path, media_url, created_at")
          .single<GalleryPhoto>();
        if (saved.error || !saved.data) {
          await supabase.storage.from(MEDIA_BUCKET).remove([path]);
          throw new Error(saved.error?.message ?? "Could not save gallery photo.");
        }
        setPhotos((current) => [saved.data!, ...current]);
        added++;
      }
      setMessage(`${added} item${added === 1 ? "" : "s"} added to the TV gallery.`);
      if (inputRef.current) inputRef.current.value = "";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  async function remove(photo: GalleryPhoto) {
    if (!window.confirm(`Delete “${photo.title}” from the school gallery?`)) return;
    setDeleting(photo.id);
    setError("");
    setMessage("");
    const supabase = createClient();
    const result = await supabase.from("school_gallery").delete().eq("id", photo.id);
    if (result.error) {
      setError(result.error.message);
      setDeleting(null);
      return;
    }
    setPhotos((current) => current.filter((item) => item.id !== photo.id));
    const storageResult = await supabase.storage.from(MEDIA_BUCKET).remove([photo.media_path]);
    setMessage(storageResult.error ? "Photo removed from the gallery. Its stored file could not be removed." : "Photo deleted from the gallery.");
    setDeleting(null);
  }

  return (
    <section className="space-y-5 rounded-2xl bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Gallery photos & videos <span className="font-normal text-slate-500">({photos.length}/{MAX_PHOTOS})</span></h2>
          <p className="mt-1 text-sm text-slate-500">Photos: JPG, PNG, WEBP up to 20 MB · Videos: MP4, WEBM, MOV of any size (large videos are compressed automatically before upload). Videos play on the TV without sound.</p>
        </div>
        <label className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-semibold text-white ${busy || disabled || photos.length >= MAX_PHOTOS ? "pointer-events-none bg-slate-400" : "bg-indigo-600 hover:bg-indigo-500"}`}>
          {busy ? "Uploading…" : `＋ Upload ${photos.length >= MAX_PHOTOS ? "(gallery full)" : "photos / videos"}`}
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
            multiple
            disabled={busy || disabled || photos.length >= MAX_PHOTOS}
            className="sr-only"
            onChange={(event) => void upload(event.currentTarget.files)}
          />
        </label>
      </div>

      {progress && <p role="status" className="rounded-lg bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-800">⏳ {progress}</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p>}

      {photos.length ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((photo) => (
            <article key={photo.id} className="overflow-hidden rounded-xl border bg-white">
              {isVideoPath(photo.media_path) ? (
                <div className="relative">
                  <video src={photo.media_url} muted playsInline preload="metadata" controls className="aspect-video w-full bg-black object-contain" />
                  <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white">🎬 VIDEO</span>
                </div>
              ) : (
                <img src={photo.media_url} alt={photo.title} className="aspect-video w-full object-cover" />
              )}
              {editingId === photo.id ? (
                <form
                  className="space-y-2 p-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void saveRename(photo);
                  }}
                >
                  <input
                    autoFocus
                    value={draftTitle}
                    maxLength={160}
                    onChange={(event) => setDraftTitle(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") cancelRename();
                    }}
                    aria-label="Photo name"
                    placeholder="Photo name shown on TV"
                    className="w-full rounded-md border px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={cancelRename} disabled={saving} className="rounded-md border px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">
                      Cancel
                    </button>
                    <button type="submit" disabled={saving || !draftTitle.trim()} className="rounded-md bg-indigo-600 px-2 py-1 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50">
                      {saving ? "Saving…" : "Save"}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex items-center justify-between gap-2 p-3">
                  <p className="min-w-0 truncate text-sm font-medium" title={photo.title}>{photo.title}</p>
                  <div className="flex shrink-0 gap-1.5">
                    <button type="button" onClick={() => startRename(photo)} disabled={disabled || Boolean(deleting) || busy || Boolean(editingId)} className="rounded-md border border-indigo-200 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50">
                      Rename
                    </button>
                    <button type="button" onClick={() => void remove(photo)} disabled={Boolean(deleting) || busy || Boolean(editingId)} className="rounded-md border border-red-200 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                      {deleting === photo.id ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed p-10 text-center text-sm text-slate-500">No gallery items yet. Upload photos or videos to show them on the TV.</div>
      )}
    </section>
  );
}
