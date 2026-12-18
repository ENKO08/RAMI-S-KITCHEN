/**
 * POST /api/orders — places an order against Supabase (used when Supabase is connected).
 * Prices and delivery fees are recomputed server-side, stock is deducted atomically by the
 * place_order() Postgres function, Paystack payments are verified, and Rami's phone gets an SMS.
 */
import { newOrderMessage, resolveOwnerPhone, sendArkeselSms } from "@/lib/arkesel";
import { toGhanaMsisdn } from "@/lib/format";
import { verifyPaystack } from "@/lib/paystack";
import { DELIVERY_ZONES } from "@/lib/seed";
import { getServiceClient, json } from "@/lib/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface Body {
  customer_name?: string;
  customer_phone?: string;
  zone_id?: string;
  landmark?: string;
  items?: { item_id: string; qty: number }[];
  payment_method?: "online" | "on_delivery";
  payment_reference?: string | null;
}

export async function POST(req: Request) {
  const db = getServiceClient();
  if (!db) return json({ error: "Supabase is not configured on the server" }, 503);

  const b = (await req.json().catch(() => ({}))) as Body;
  const name = (b.customer_name || "").trim().slice(0, 80);
  const phone = (b.customer_phone || "").trim();
  const zone = DELIVERY_ZONES.find((z) => z.id === b.zone_id);
  const landmark = (b.landmark || "").trim().slice(0, 240);
  const items = (b.items || []).filter((l) => typeof l.item_id === "string" && Number.isInteger(l.qty) && l.qty > 0 && l.qty <= 50);

  if (!name) return json({ error: "Please enter your name" }, 400);
  if (!toGhanaMsisdn(phone)) return json({ error: "Please enter a valid Ghana phone number" }, 400);
  if (!zone) return json({ error: "Please choose a Tamale delivery zone or Store Pickup" }, 400);
  if (zone.id !== "pickup" && landmark.length < 3) return json({ error: "Please add a landmark or house number" }, 400);
  if (items.length === 0) return json({ error: "Your cart is empty" }, 400);
  if (b.payment_method !== "online" && b.payment_method !== "on_delivery") return json({ error: "Choose a payment method" }, 400);

  // Server-side total for payment verification.
  const { data: priced, error: priceErr } = await db
    .from("menu_items")
    .select("id, price")
    .in("id", items.map((l) => l.item_id));
  if (priceErr) return json({ error: priceErr.message }, 500);
  const subtotal = items.reduce((s, l) => s + Number(priced?.find((p) => p.id === l.item_id)?.price ?? 0) * l.qty, 0);
  const total = subtotal + zone.fee;

  let payment_status: "paid" | "pending" = "pending";
  if (b.payment_method === "online" && b.payment_reference) {
    const v = await verifyPaystack(b.payment_reference);
    if (v.ok && v.amountGhs + 0.001 >= total) payment_status = "paid";
  }

  const { data: order, error } = await db.rpc("place_order", {
    p: {
      customer_name: name,
      customer_phone: phone,
      zone_id: zone.id,
      zone_label: zone.label,
      delivery_fee: zone.fee,
      landmark,
      items,
      payment_method: b.payment_method,
      payment_status,
      payment_reference: b.payment_reference ?? null,
    },
  });

  if (error) {
    const m = error.message.match(/OUT_OF_STOCK:(.+)/);
    return json({ error: m ? `Sorry, ${m[1]} just sold out or has fewer left. Please update your cart.` : error.message }, 409);
  }

  const owner = await resolveOwnerPhone();
  const sms = owner ? await sendArkeselSms(owner, newOrderMessage(order), "new_order") : null;
  return json({ order, sms });
}
