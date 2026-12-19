/**
 * POST /api/orders/confirm  { order_id, reference }
 * Called by the website / app right after Paystack's checkout reports success. We never trust the
 * browser: the reference is verified with Paystack using the secret key, and it must belong to this
 * order (metadata.order_id) and cover the order total. The Paystack webhook does the same thing, so
 * the order is still confirmed if the customer's phone loses signal at this point.
 */
import { markOrderPaid } from "@/lib/orders";
import { verifyPaystack } from "@/lib/paystack";
import { getServiceClient, json } from "@/lib/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const db = getServiceClient();
  if (!db) return json({ error: "Supabase is not configured on the server" }, 503);
  const { order_id, reference } = (await req.json().catch(() => ({}))) as { order_id?: string; reference?: string };
  if (!order_id || !reference) return json({ error: "Missing order or payment reference" }, 400);

  const v = await verifyPaystack(reference);
  if (v.ok && v.orderId && v.orderId !== order_id) return json({ error: "This payment belongs to a different order." }, 409);

  if (!v.ok) {
    // MoMo approvals can take a moment. The webhook will confirm it; tell the customer it's pending.
    const { data: order } = await db.from("orders").select("*").eq("id", order_id).maybeSingle();
    if (!order) return json({ error: "Order not found" }, 404);
    return json({ order, confirmed: order.payment_status === "paid", detail: v.status ?? v.detail });
  }

  const r = await markOrderPaid(db, order_id, v.reference ?? reference, v.amountGhs);
  if (!r.ok) return json({ error: r.error }, r.status);
  return json({ order: r.order, confirmed: r.order.payment_status === "paid" });
}
