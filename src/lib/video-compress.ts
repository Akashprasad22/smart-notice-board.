// 🎬 Bada video browser mein hi chhota karo (720p, bina awaaz) taaki Supabase ki 50 MB limit mein aa jaye.
// Video ek baar chalta hai aur canvas se record hota hai — isliye jitna lamba video, utna time.
// TV pe video waise bhi bina awaaz chalta hai, isliye awaaz hata di (size bhi kam hota hai).

export type CompressedVideo = { blob: Blob; mime: string; extension: "mp4" | "webm" };

const MAX_LONG_SIDE = 1280;
const MAX_SHORT_SIDE = 720;
const FPS = 30;

function pickRecorderType(): { mime: string; extension: "mp4" | "webm" } | null {
  if (typeof MediaRecorder === "undefined") return null;
  const options: { mime: string; extension: "mp4" | "webm" }[] = [
    { mime: "video/mp4;codecs=avc1", extension: "mp4" },
    { mime: "video/mp4", extension: "mp4" },
    { mime: "video/webm;codecs=vp9", extension: "webm" },
    { mime: "video/webm;codecs=vp8", extension: "webm" },
    { mime: "video/webm", extension: "webm" },
  ];
  return options.find((o) => MediaRecorder.isTypeSupported(o.mime)) ?? null;
}

export function canCompressVideo(): boolean {
  return typeof document !== "undefined" && pickRecorderType() !== null && "captureStream" in HTMLCanvasElement.prototype;
}

/**
 * Video ko chhota karo. targetBytes = kitna bada output chahiye (approx).
 * onProgress(0..1) — kitna ho gaya.
 */
export async function compressVideo(
  file: Blob,
  { targetBytes, onProgress }: { targetBytes: number; onProgress?: (fraction: number) => void },
): Promise<CompressedVideo> {
  const type = pickRecorderType();
  if (!type || !("captureStream" in HTMLCanvasElement.prototype)) {
    throw new Error("This browser cannot shrink videos. Please use the latest Google Chrome or Microsoft Edge.");
  }

  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  // Page pe chhupa ke rakho (kuch browser detached video ke frame nahi dete)
  Object.assign(video.style, { position: "fixed", left: "-9999px", top: "0", width: "2px", height: "2px", opacity: "0", pointerEvents: "none" });
  document.body.appendChild(video);

  let stream: MediaStream | null = null;
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("This video format cannot be opened in the browser. Please convert it to MP4 (H.264) and try again."));
    });

    const duration = video.duration;
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!Number.isFinite(duration) || duration <= 0 || !width || !height) {
      throw new Error("Could not read the video length. Please convert it to MP4 and try again.");
    }

    // Bitrate = target size / video ki lambai (thoda margin rakh ke), max 5 Mbps
    const bitsPerSecond = Math.round(Math.min(5_000_000, Math.max(150_000, ((targetBytes * 8) / duration) * 0.85)));

    // Lamba video = kam bitrate → resolution bhi kam karo taaki saaf dikhe (720p → 480p → 360p)
    const shortSide = bitsPerSecond >= 1_200_000 ? MAX_SHORT_SIDE : bitsPerSecond >= 600_000 ? 480 : 360;
    const longSide = Math.round((shortSide * MAX_LONG_SIDE) / MAX_SHORT_SIDE);
    const scale = Math.min(1, longSide / Math.max(width, height), shortSide / Math.min(width, height));
    const outW = Math.max(2, Math.round((width * scale) / 2) * 2);
    const outH = Math.max(2, Math.round((height * scale) / 2) * 2);

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not prepare the video for shrinking.");

    stream = canvas.captureStream(FPS);
    const recorder = new MediaRecorder(stream, { mimeType: type.mime, videoBitsPerSecond: bitsPerSecond });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    const stopped = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });

    let done = false;
    const draw = () => {
      if (done) return;
      ctx.drawImage(video, 0, 0, outW, outH);
      onProgress?.(Math.min(0.99, video.currentTime / duration));
      if ("requestVideoFrameCallback" in video) video.requestVideoFrameCallback(draw);
      else requestAnimationFrame(draw);
    };

    const ended = new Promise<void>((resolve, reject) => {
      video.onended = () => resolve();
      video.onerror = () => reject(new Error("The video stopped playing while shrinking. Please try again."));
    });

    ctx.drawImage(video, 0, 0, outW, outH);
    recorder.start(1000);
    await video.play();
    draw();
    await ended;
    done = true;
    ctx.drawImage(video, 0, 0, outW, outH);
    recorder.stop();
    await stopped;

    onProgress?.(1);
    const blob = new Blob(chunks, { type: type.mime.split(";")[0] });
    if (!blob.size) throw new Error("Shrinking failed — the result was empty. Please try again with Chrome or Edge.");
    return { blob, mime: type.mime.split(";")[0], extension: type.extension };
  } finally {
    stream?.getTracks().forEach((track) => track.stop());
    video.pause();
    video.removeAttribute("src");
    video.load();
    video.remove();
    URL.revokeObjectURL(url);
  }
}
