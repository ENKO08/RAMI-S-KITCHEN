/**
 * POST /api/orders/cancel  { order_id }
 * Lets a customer back out of an online order they haven't paid for. Only orders still
 * "awaiting_payment" can be cancelled; their reserved stock goes back on the menu.
 */
import { getServiceClient, json } from "@/lib/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const db = getServiceClient();
  if (!db) return json({ error: "Supabase is not configured on the server" }, 503);
  const { order_id } = (await req.json().catch(() => ({}))) as { order_id?: string };
  if (!order_id) return json({ error: "Missing order" }, 400);
  const { data, error } = await db.rpc("cancel_unpaid_order", { p_id: order_id });
  if (error) return json({ error: error.message }, 500);
  return json({ cancelled: Boolean(data && data.id) });
}
