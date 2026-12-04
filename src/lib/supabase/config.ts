export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

// Key abhi .env.local mein daali nahi gayi to app crash na ho, message dikhaye
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);
