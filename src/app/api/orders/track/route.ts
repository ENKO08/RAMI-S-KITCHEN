/**
 * POST /api/orders/track — lets a customer follow their order without an account.
 *
 *  - { phone, code }: the 6-character order number from the receipt plus the phone used to order.
 *  - { orders: [{ id, phone }] }: orders this device placed (saved in the browser at checkout).
 *
 * Both need the phone number that placed the order, and only order progress is returned
 * (no names, phone numbers or addresses).
 */
import { shortId, toGhanaMsisdn } from "@/lib/format";
import { getServiceClient, json } from "@/lib/server";
import type { TrackedOrder } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FIELDS = "id, status, payment_method, payment_status, items, zone_label, delivery_fee, discount, total, created_at, customer_phone";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Row = TrackedOrder & { customer_phone: string };

const samePhone = (a: string, b: string) => {
  const x = toGhanaMsisdn(a);
  return Boolean(x) && x === toGhanaMsisdn(b);
};

const publicView = ({ customer_phone: _p, ...o }: Row): TrackedOrder => ({
  ...o,
  delivery_fee: Number(o.delivery_fee),
  discount: Number(o.discount ?? 0),
  total: Number(o.total),
});

export async function POST(req: Request) {
  const db = getServiceClient();
  if (!db) return json({ error: "Supabase is not configured on the server" }, 503);
  const b = (await req.json().catch(() => ({}))) as { phone?: string; code?: string; orders?: { id: string; phone: string }[] };

  if (Array.isArray(b.orders)) {
    const wanted = b.orders.filter((o) => typeof o?.id === "string" && UUID.test(o.id) && typeof o.phone === "string").slice(0, 30);
    if (!wanted.length) return json({ orders: [] });
    const { data, error } = await db.from("orders").select(FIELDS).in("id", wanted.map((o) => o.id));
    if (error) return json({ error: error.message }, 500);
    const rows = (data as Row[]).filter((r) => wanted.some((w) => w.id === r.id && samePhone(w.phone, r.customer_phone)));
    return json({ orders: rows.map(publicView) });
  }

  const msisdn = toGhanaMsisdn(String(b.phone ?? ""));
  const code = String(b.code ?? "").replace(/[^0-9a-z]/gi, "").toUpperCase();
  if (!msisdn) return json({ error: "Enter the phone number you ordered with." }, 400);
  if (code.length !== 6) return json({ error: "Enter the 6-character order number from your receipt (e.g. 4F2A9C)." }, 400);

  // Phone numbers are stored as typed (spaces, +233…), so compare them normalised here.
  // Tracking covers the last 60 days of orders.
  const since = new Date(Date.now() - 60 * 24 * 3600 * 1000).toISOString();
  const { data, error } = await db
    .from("orders")
    .select(FIELDS)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) return json({ error: error.message }, 500);
  const match = (data as Row[]).find((r) => samePhone(r.customer_phone, msisdn) && shortId(r.id) === code);
  if (!match) return json({ error: "We couldn't find that order. Check the order number and phone, or call us." }, 404);
  return json({ orders: [publicView(match)] });
}
