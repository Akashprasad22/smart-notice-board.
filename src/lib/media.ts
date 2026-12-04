// Upload ke niyam — browser (form) aur server (save) dono yahi use karte hain

export const MEDIA_BUCKET = "notice-media";

export const IMAGE_MAX_BYTES = 20 * 1024 * 1024; // 20 MB
export const PDF_MAX_BYTES = 30 * 1024 * 1024; // 30 MB

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const PDF_TYPES = ["application/pdf"];

// 🎬 Gallery video (migration 016) — Supabase free plan ki max file 50 MB
export const VIDEO_MAX_BYTES = 50 * 1024 * 1024; // 50 MB (Supabase mein save hone wali file)
// Isse bada video browser khud chhota (compress) karke 50 MB se neeche laata hai — input ki koi limit nahi
export const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

/** Gallery item video hai? (path/url ke extension se) */
export function isVideoPath(pathOrUrl: string): boolean {
  return /\.(mp4|webm|mov)(\?|#|$)/i.test(pathOrUrl);
}

export type MediaKind = "image" | "pdf";

export function mediaKindOf(mime: string): MediaKind | null {
  if (IMAGE_TYPES.includes(mime)) return "image";
  if (PDF_TYPES.includes(mime)) return "pdf";
  return null;
}

/** File theek hai to null, warna English error message */
export function validateMediaFile(file: { type: string; size: number }): string | null {
  const kind = mediaKindOf(file.type);
  if (!kind) return "Only JPG, PNG, WEBP, GIF images or PDF files are allowed.";
  if (kind === "image" && file.size > IMAGE_MAX_BYTES) return "Image is too large. Maximum size is 20 MB.";
  if (kind === "pdf" && file.size > PDF_MAX_BYTES) return "PDF is too large. Maximum size is 30 MB.";
  if (file.size === 0) return "The file is empty.";
  return null;
}

export function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
