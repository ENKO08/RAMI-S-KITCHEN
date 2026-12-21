/**
 * POST /api/orders — places an order against Supabase (used by the website and the mobile app).
 *
 * Prices and delivery fees are recomputed server-side and stock is deducted atomically by the
 * place_order() Postgres function.
 *
 *  - Pay on delivery / pickup: the order goes straight to the kitchen ("new") and Rami's gets an SMS.
 *  - Online (Paystack): the order is SAVED FIRST as "awaiting_payment" with its stock reserved, and
 *    the response carries what the checkout needs to open Paystack. The order is marked paid by
 *    /api/orders/confirm (called by the app after payment) or /api/paystack/webhook (called by
 *    Paystack itself), whichever arrives first; only then does Rami's get the SMS. Unpaid orders
 *    release their stock after 30 minutes.
 *
 *  - Optional coupon_code and notes. place_order() checks the coupon and waives delivery when any
 *    item has free_delivery (weekly / monthly plans), so the client can never set its own price.
 */
import { toGhanaMsisdn } from "@/lib/format";
import { markOrderPaid, notifyOwnerOfOrder, paystackEmailFor } from "@/lib/orders";
import { DELIVERY_ZONES } from "@/lib/seed";
import { getServiceClient, json } from "@/lib/server";
import type { Order, PaymentRequest } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface Body {
  customer_name?: string;
  customer_phone?: string;
  zone_id?: string;
  landmark?: string;
  items?: { item_id: string; qty: number }[];
  payment_method?: "online" | "on_delivery";
  coupon_code?: string;
  notes?: string;
}

export async function POST(req: Request) {
  const db = getServiceClient();
  if (!db) return json({ error: "Supabase is not configured on the server" }, 503);

  const b = (await req.json().catch(() => ({}))) as Body;
  const name = (b.customer_name || "").trim().slice(0, 80);
  const phone = (b.customer_phone || "").trim();
  const msisdn = toGhanaMsisdn(phone);
  const zone = DELIVERY_ZONES.find((z) => z.id === b.zone_id);
  const landmark = (b.landmark || "").trim().slice(0, 240);
  const notes = (b.notes || "").trim().slice(0, 300);
  const coupon_code = (b.coupon_code || "").trim().toUpperCase().replace(/\s+/g, "").slice(0, 24) || null;
  const items = (b.items || []).filter((l) => typeof l.item_id === "string" && Number.isInteger(l.qty) && l.qty > 0 && l.qty <= 50);

  if (!name) return json({ error: "Please enter your name" }, 400);
  if (!msisdn) return json({ error: "Please enter a valid Ghana phone number" }, 400);
  if (!zone) return json({ error: "Please choose a Tamale delivery zone or Store Pickup" }, 400);
  if (zone.id !== "pickup" && landmark.length < 3) return json({ error: "Please add a landmark or house number" }, 400);
  if (items.length === 0) return json({ error: "Your cart is empty" }, 400);
  if (b.payment_method !== "online" && b.payment_method !== "on_delivery") return json({ error: "Choose a payment method" }, 400);
  const online = b.payment_method === "online";
  if (online && !process.env.PAYSTACK_SECRET_KEY) {
    return json({ error: "Online payment isn't available right now. Please choose pay on delivery." }, 400);
  }

  // Put back stock held by online orders that were never paid, so it can be sold again.
  await db.rpc("release_stale_orders", { p_minutes: 30 });

  const { data: order, error } = await db.rpc("place_order", {
    p: {
      customer_name: name,
      customer_phone: phone,
      zone_id: zone.id,
      zone_label: zone.label,
      delivery_fee: zone.fee,
      landmark,
      notes,
      coupon_code,
      items,
      payment_method: b.payment_method,
      payment_status: "pending",
      status: online ? "awaiting_payment" : "new",
    },
  });

  if (error) {
    const m = error.message.match(/OUT_OF_STOCK:(.+)/);
    const coupon = error.message.match(/COUPON_INVALID:(.+)/);
    if (coupon) return json({ error: coupon[1], coupon_error: true }, 409);
    return json({ error: m ? `Sorry, ${m[1]} just sold out or has fewer left. Please update your cart.` : error.message }, 409);
  }
  const placed = order as Order;

  // A coupon covered the whole order: nothing to collect online, so confirm it straight away.
  if (online && Number(placed.total) <= 0) {
    const r = await markOrderPaid(db, placed.id, "COUPON", 0);
    if (!r.ok) return json({ error: r.error }, r.status);
    return json({ order: r.order, payment: null });
  }

  if (online) {
    const payment: PaymentRequest = { order_id: placed.id, amount: Number(placed.total), currency: "GHS", email: paystackEmailFor(msisdn) };
    return json({ order: placed, payment });
  }

  const sms = await notifyOwnerOfOrder(placed);
  return json({ order: placed, payment: null, sms });
}
