// 🖥️ Split screen: TV ke layouts aur har hisse (zone) mein kya chale

export type LayoutKey = "full" | "split" | "main_side" | "three";
export type ZoneKey = "all" | "events" | "exams" | "idle" | "weather" | "thought" | "news";

export const LAYOUTS: Record<LayoutKey, { label: string; cols: string; zones: number; defaults: ZoneKey[] }> = {
  full: { label: "Full screen", cols: "1fr", zones: 1, defaults: ["all"] },
  split: { label: "Split 50 / 50", cols: "1fr 1fr", zones: 2, defaults: ["all", "idle"] },
  main_side: { label: "Main + side", cols: "2fr 1fr", zones: 2, defaults: ["all", "idle"] },
  three: { label: "3 columns", cols: "1fr 1fr 1fr", zones: 3, defaults: ["events", "exams", "idle"] },
};

// Zone ke andar /display kin settings ke saath chale
export const ZONES: Record<ZoneKey, { label: string; query: string }> = {
  all: { label: "📋 All notices", query: "" },
  events: { label: "🎉 Events & festivals", query: "cat=event,festival,sports,holiday" },
  exams: { label: "📝 Exams & results", query: "cat=exam,result" },
  idle: { label: "🌤️ Thought, weather & news", query: "idle=all" },
  weather: { label: "🌤️ Weather only", query: "idle=weather" },
  thought: { label: "💡 Thought & fact", query: "idle=thought" },
  news: { label: "📰 Student news", query: "idle=news" },
};

export function isLayout(v: unknown): v is LayoutKey {
  return typeof v === "string" && v in LAYOUTS;
}

/** Layout ke hisaab se zones poore karo (kam ho to default se bharo, zyada ho to kaato) */
export function normalizeZones(layout: LayoutKey, zones: unknown): ZoneKey[] {
  const list = Array.isArray(zones) ? zones.filter((z): z is ZoneKey => typeof z === "string" && z in ZONES) : [];
  const L = LAYOUTS[layout];
  return Array.from({ length: L.zones }, (_, i) => list[i] ?? L.defaults[i]);
}
