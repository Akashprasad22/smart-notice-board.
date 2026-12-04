// 🌤️ Weather ka data (Open-Meteo, free) — TV aur server dono use karte hain

export type WeatherDay = { date: string; code: number; max: number; min: number };
export type WeatherData = {
  place: string;
  temp: number;
  feelsLike: number;
  humidity: number;
  code: number;
  isDay: boolean;
  sunrise: string | null; // "05:55"
  sunset: string | null;
  days: WeatherDay[];
};

// WMO weather code → icon + label
export function weatherInfo(code: number, isDay = true): { icon: string; label: string } {
  if (code === 0) return { icon: isDay ? "☀️" : "🌙", label: "Clear sky" };
  if (code === 1) return { icon: isDay ? "🌤️" : "🌙", label: "Mostly clear" };
  if (code === 2) return { icon: isDay ? "⛅" : "☁️", label: "Partly cloudy" };
  if (code === 3) return { icon: "☁️", label: "Cloudy" };
  if (code === 45 || code === 48) return { icon: "🌫️", label: "Foggy / Misty" };
  if (code >= 51 && code <= 57) return { icon: isDay ? "🌦️" : "🌧️", label: "Drizzle" };
  if (code >= 61 && code <= 67) return { icon: "🌧️", label: "Rain" };
  if (code >= 71 && code <= 77) return { icon: "❄️", label: "Snow" };
  if (code >= 80 && code <= 82) return { icon: "🌧️", label: "Rain showers" };
  if (code === 85 || code === 86) return { icon: "🌨️", label: "Snow showers" };
  if (code >= 95) return { icon: "⛈️", label: "Thunderstorm" };
  return { icon: "🌡️", label: "Weather" };
}

/**
 * Abhi din hai ya raat — TV ki ghadi + aaj ka sunrise/sunset ("06:10" / "16:58").
 * Server ka isDay 10–30 min purana ho sakta hai; isse shaam hote hi 🌙 aa jata hai.
 */
export function isDaytime(weather: Pick<WeatherData, "isDay" | "sunrise" | "sunset">, now: Date = new Date()): boolean {
  const toMin = (t: string | null) => {
    const m = t?.match(/^(\d{1,2}):(\d{2})/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const rise = toMin(weather.sunrise);
  const set = toMin(weather.sunset);
  if (rise === null || set === null) return weather.isDay;
  const cur = now.getHours() * 60 + now.getMinutes();
  return cur >= rise && cur < set;
}

/** Mausam ke hisaab se background (TV pe) */
export function weatherBackground(code: number, isDay: boolean): string {
  if (!isDay) return "linear-gradient(160deg, #0f172a 0%, #1e1b4b 50%, #020617 100%)";
  if (code >= 95) return "linear-gradient(160deg, #334155 0%, #1e293b 50%, #0f172a 100%)";
  if (code >= 51) return "linear-gradient(160deg, #475569 0%, #1e3a8a 55%, #0f172a 100%)";
  if (code === 45 || code === 48) return "linear-gradient(160deg, #64748b 0%, #334155 50%, #0f172a 100%)";
  if (code >= 2) return "linear-gradient(160deg, #38bdf8 0%, #2563eb 50%, #1e3a8a 100%)";
  return "linear-gradient(160deg, #fbbf24 0%, #0ea5e9 45%, #1d4ed8 100%)";
}
