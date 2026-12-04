import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL } from "./config";

// Browser (client components) ke liye — TV display yahi use karta hai
export function createClient() {
  return createBrowserClient(SUPABASE_URL, SUPABASE_KEY);
}
