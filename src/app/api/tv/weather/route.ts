import { NextResponse, type NextRequest } from "next/server";
import { getWeather } from "@/lib/server/idle";

// 🌤️ TV ke liye weather (public, refreshed every 5 min) — sheher Admin Panel → Settings se
export async function GET(request: NextRequest) {
  try {
    // ?school=<id> → us school ka sheher (har school ka apna TV)
    const weather = await getWeather(request.nextUrl.searchParams.get("school"));
    return NextResponse.json(
      { weather },
      { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=300" } },
    );
  } catch {
    return NextResponse.json({ weather: null }, { status: 200 });
  }
}
