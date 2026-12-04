import type { NoticeCategory } from "./types";

export type PatternKind = "dots" | "stripes" | "grid" | "waves" | "none";
export type ParticleKind = "confetti" | "sparkle" | "none";

export interface CategoryTheme {
  label: string;
  icon: string;
  /** Admin panel ke liye Tailwind gradient (chhote cards) */
  gradient: string;
  /** Badge ka rang */
  accent: string;
  /** TV ka poora background (CSS) */
  background: string;
  /** Peeche chamakte hue 2 glow blobs ke rang */
  glows: [string, string];
  /** Background mein udte hue icons */
  motifs: string[];
  pattern: PatternKind;
  particles: ParticleKind;
  /** Peeche ghoomti hui roshni ki kirne (result/festival jaise khushi wale notices) */
  rays: boolean;
}

// Har category ka apna design. TV pe yahi background banta hai.
// Step 4 mein AI notice padh ke isi list mein se sahi theme chunega.
export const categoryThemes: Record<NoticeCategory, CategoryTheme> = {
  sports: {
    label: "Sports",
    icon: "🏅",
    gradient: "from-orange-600 via-red-700 to-rose-950",
    accent: "bg-orange-300 text-orange-950",
    background:
      "radial-gradient(ellipse at 15% 0%, #f97316 0%, transparent 40%), radial-gradient(ellipse at 100% 100%, #450a0a 0%, transparent 60%), linear-gradient(135deg, #ea580c 0%, #b91c1c 40%, #4c0519 100%)",
    glows: ["#fb923c", "#facc15"],
    motifs: ["⚽", "🏏", "🏀", "🏐", "🎾", "🏃", "🏆", "🥇"],
    pattern: "stripes",
    particles: "none",
    rays: false,
  },
  event: {
    label: "Event",
    icon: "🎉",
    gradient: "from-fuchsia-700 via-purple-800 to-indigo-950",
    accent: "bg-fuchsia-300 text-fuchsia-950",
    background:
      "radial-gradient(ellipse at 80% 10%, #e879f9 0%, transparent 50%), radial-gradient(ellipse at 0% 100%, #4338ca 0%, transparent 60%), linear-gradient(135deg, #a21caf 0%, #6b21a8 50%, #1e1b4b 100%)",
    glows: ["#f0abfc", "#818cf8"],
    motifs: ["🎉", "🎈", "🎊", "✨", "🎤", "🎶", "🎭", "🎁"],
    pattern: "dots",
    particles: "confetti",
    rays: false,
  },
  festival: {
    label: "Festival",
    icon: "🪔",
    gradient: "from-amber-500 via-orange-700 to-purple-950",
    accent: "bg-amber-200 text-amber-950",
    background:
      "radial-gradient(ellipse at 50% 0%, #fbbf24 0%, transparent 45%), radial-gradient(ellipse at 100% 100%, #581c87 0%, transparent 60%), linear-gradient(160deg, #d97706 0%, #9a3412 45%, #3b0764 100%)",
    glows: ["#fde047", "#f472b6"],
    motifs: ["🪔", "🎆", "✨", "🌼", "🎇", "🪷", "🌺", "⭐"],
    pattern: "waves",
    particles: "sparkle",
    rays: true,
  },
  holiday: {
    label: "Holiday",
    icon: "🏖️",
    gradient: "from-emerald-600 via-teal-800 to-slate-950",
    accent: "bg-emerald-200 text-emerald-950",
    background:
      "radial-gradient(ellipse at 85% 5%, #fde68a 0%, transparent 35%), radial-gradient(ellipse at 0% 100%, #134e4a 0%, transparent 60%), linear-gradient(170deg, #0ea5e9 0%, #0d9488 45%, #064e3b 100%)",
    glows: ["#fef08a", "#5eead4"],
    motifs: ["🌴", "☀️", "🏖️", "✈️", "🐚", "🌊", "🍉", "😎"],
    pattern: "waves",
    particles: "none",
    rays: false,
  },
  exam: {
    label: "Examination",
    icon: "📝",
    gradient: "from-sky-700 via-blue-800 to-slate-950",
    accent: "bg-sky-200 text-sky-950",
    background:
      "radial-gradient(ellipse at 15% 0%, #38bdf8 0%, transparent 45%), radial-gradient(ellipse at 100% 100%, #0f172a 0%, transparent 60%), linear-gradient(135deg, #0369a1 0%, #1e3a8a 50%, #0f172a 100%)",
    glows: ["#7dd3fc", "#a5b4fc"],
    motifs: ["📚", "✏️", "📝", "📐", "🧮", "🔬", "⏰", "🎒"],
    pattern: "grid",
    particles: "none",
    rays: false,
  },
  result: {
    label: "Result",
    icon: "🏆",
    gradient: "from-amber-600 via-orange-800 to-stone-950",
    accent: "bg-amber-200 text-amber-950",
    background:
      "radial-gradient(ellipse at 75% 25%, #f59e0b 0%, transparent 40%), radial-gradient(ellipse at 0% 100%, #1c1917 0%, transparent 60%), linear-gradient(135deg, #b45309 0%, #7c2d12 45%, #1c1917 100%)",
    glows: ["#fde68a", "#fb923c"],
    motifs: ["🏆", "⭐", "🎓", "🥇", "📜", "🌟", "🎖️", "💯"],
    pattern: "dots",
    particles: "confetti",
    rays: true,
  },
  urgent: {
    label: "Urgent",
    icon: "🚨",
    gradient: "from-red-600 via-red-800 to-black",
    accent: "bg-white text-red-700",
    background:
      "radial-gradient(ellipse at 50% 0%, #ef4444 0%, transparent 55%), linear-gradient(160deg, #b91c1c 0%, #7f1d1d 50%, #0a0a0a 100%)",
    glows: ["#f87171", "#fbbf24"],
    motifs: ["⚠️", "🚨", "📢"],
    pattern: "stripes",
    particles: "none",
    rays: false,
  },
  general: {
    label: "Notice",
    icon: "📢",
    gradient: "from-slate-600 via-slate-800 to-slate-950",
    accent: "bg-slate-200 text-slate-900",
    background:
      "radial-gradient(ellipse at 20% 0%, #6366f1 0%, transparent 45%), radial-gradient(ellipse at 100% 100%, #0f172a 0%, transparent 60%), linear-gradient(135deg, #334155 0%, #1e293b 50%, #020617 100%)",
    glows: ["#a5b4fc", "#67e8f9"],
    motifs: ["📢", "📌", "🗓️", "💡", "🏫", "✉️"],
    pattern: "grid",
    particles: "sparkle",
    rays: false,
  },
};
