import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Accepts the new publishable key (sb_publishable_…) or the legacy anon key.
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

let browserClient: SupabaseClient | null = null;

/**
 * Browser client (publishable key). Returns null when env vars are missing so the app runs on localStorage.
 * The session is persisted only so the owner stays signed in to the admin console; customers never sign in.
 */
export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!browserClient) {
    browserClient = createClient(url!, anonKey!, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "ramis-owner-auth" },
      realtime: { params: { eventsPerSecond: 5 } },
    });
  }
  return browserClient;
}

export const PHOTO_BUCKET = "ramis-products";
