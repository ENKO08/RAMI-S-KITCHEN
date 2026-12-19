/**
 * POST /api/paystack/webhook — Paystack calls this when a payment succeeds.
 * Set it in Paystack → Settings → API Keys & Webhooks → Live Webhook URL:
 *   https://<your-site>/api/paystack/webhook
 *
 * The x-paystack-signature header is checked against PAYSTACK_SECRET_KEY, so nobody else can
 * mark orders paid. This makes payments safe even if the customer closes the app or loses signal
 * right after paying: the order is confirmed here and Rami's still gets the SMS (exactly once).
 */
import { markOrderPaid } from "@/lib/orders";
import { isValidPaystackSignature, metadataOrderId } from "@/lib/paystack";
import { getServiceClient, json } from "@/lib/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PaystackEvent {
  event?: string;
  data?: { reference?: string; status?: string; amount?: number; currency?: string; metadata?: unknown };
}

export async function POST(req: Request) {
  const raw = await req.text();
  if (!isValidPaystackSignature(raw, req.headers.get("x-paystack-signature"))) {
    return json({ error: "Invalid signature" }, 401);
  }

  let evt: PaystackEvent;
  try {
    evt = JSON.parse(raw) as PaystackEvent;
  } catch {
    return json({ ok: true }); // malformed but signed: nothing to do, don't make Paystack retry
  }
  if (evt.event !== "charge.success" || evt.data?.status !== "success" || evt.data.currency !== "GHS" || !evt.data.reference) {
    return json({ ok: true, ignored: evt.event });
  }

  const db = getServiceClient();
  if (!db) return json({ error: "Supabase is not configured on the server" }, 503); // Paystack retries later

  const reference = evt.data.reference;
  let orderId = metadataOrderId(evt.data.metadata);
  if (!orderId) {
    const { data } = await db.from("orders").select("id").eq("payment_reference", reference).maybeSingle();
    orderId = data?.id;
  }
  if (!orderId) return json({ ok: true, ignored: "no matching order" });

  const r = await markOrderPaid(db, orderId, reference, (evt.data.amount ?? 0) / 100);
  if (!r.ok && r.status >= 500) return json({ error: r.error }, 500); // let Paystack retry
  return json({ ok: true, newlyPaid: r.ok ? r.newlyPaid : false, note: r.ok ? undefined : r.error });
}
