import { NextResponse } from "next/server";

// 🔄 Website ka abhi ka version — TV har 2 min puchhta hai; badla to khud reload
// (Vercel har deploy pe naya id deta hai; local pe "dev")
export const dynamic = "force-dynamic";

export function GET() {
  const version = process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || "dev";
  return NextResponse.json({ version }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
