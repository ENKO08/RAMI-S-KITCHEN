import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Service-role client for trusted server routes. Null when not configured (demo / localStorage mode). */
export function getServiceClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // Accepts the new secret key (sb_secret_…) or the legacy service_role key.
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export interface AdminContext {
  db: SupabaseClient;
  userId: string;
  email: string;
}

/**
 * Owner check for admin API routes. The browser sends the signed-in owner's Supabase access
 * token as "Authorization: Bearer …"; we confirm it with Supabase Auth and then require the
 * user to be listed in public.admins. Returns a ready-made error Response otherwise.
 */
export async function requireAdmin(req: Request): Promise<AdminContext | Response> {
  const db = getServiceClient();
  if (!db) return json({ error: "Supabase is not configured on the server" }, 503);
  const token = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!token) return json({ error: "Please sign in as the owner" }, 401);
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return json({ error: "Your session has expired. Please sign in again." }, 401);
  const { data: admin } = await db.from("admins").select("user_id").eq("user_id", data.user.id).maybeSingle();
  if (!admin) return json({ error: "This account isn't an owner account for Rami's." }, 403);
  return { db, userId: data.user.id, email: data.user.email ?? "" };
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}
