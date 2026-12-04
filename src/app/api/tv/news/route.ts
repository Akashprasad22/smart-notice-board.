import { NextResponse, type NextRequest } from "next/server";
import { getNews } from "@/lib/server/idle";

// 📰 Idle screen ke liye student/education news (public, cache). World News ticker ab Admin Panel se aata hai.
export async function GET(request: NextRequest) {
  try {
    const school = request.nextUrl.searchParams.get("school"); // har school ke apne news sources
    const news = await getNews(15, school);
    return NextResponse.json({ news }, { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=300" } });
  } catch {
    return NextResponse.json({ news: [] }, { status: 200 });
  }
}
