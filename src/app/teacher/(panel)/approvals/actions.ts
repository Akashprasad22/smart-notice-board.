"use server";

import { revalidatePath } from "next/cache";
import { adminOrError } from "@/lib/server/teacher";

// ✅ Approve → TV pe live;  ✗ Reject → wapas draft (teacher badal ke dobara bhej sakta hai)
export async function reviewNotice(id: string, decision: "approve" | "reject"): Promise<{ error?: string }> {
  const ctx = await adminOrError();
  if ("error" in ctx) return { error: ctx.error };

  const { data, error } = await ctx.supabase
    .from("notices")
    .update({ status: decision === "approve" ? "live" : "draft" })
    .eq("id", id)
    .eq("status", "pending")
    .select("id");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "This notice is no longer waiting for approval." };

  revalidatePath("/teacher", "layout");
  return {};
}
