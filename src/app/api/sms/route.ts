/**
 * Rami's — Arkesel Ghana SMS API route (Next.js App Router)
 * POST /api/sms
 *
 *  { kind: "out_for_delivery", orderId }  -> SMS to the customer          (owner login required)
 *  { kind: "test", to }                   -> test SMS from the Admin console (owner login required)
 *  { kind: "new_order", order }           -> offline preview only (simulated, never sent)
 *
 * With Supabase connected, the caller must send the signed-in owner's access token
 * ("Authorization: Bearer …", checked by requireAdmin) and order details are loaded server-side,
 * so this endpoint can never be used to send arbitrary text to arbitrary numbers. New-order
 * alerts are sent by /api/orders and the Paystack webhook, not from the browser.
 *
 * Without Supabase (localStorage preview) nobody can be authenticated, so every SMS is
 * simulated and nothing is actually sent.
 */
import { newOrderMessage, outForDeliveryMessage, sendArkeselSms, type SmsResult } from "@/lib/arkesel";
import { toGhanaMsisdn } from "@/lib/format";
import { getServiceClient, json, requireAdmin } from "@/lib/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = {
  kind?: "new_order" | "out_for_delivery" | "test";
  orderId?: string;
  to?: string;
  ownerPhone?: string;
  order?: Parameters<typeof newOrderMessage>[0];
};

const TEST_MESSAGE = "Rami's SMS alerts are working. Akwaaba! - Rami's, Tamale";

function simulated(to: string, message: string): SmsResult {
  return { status: "simulated", to: toGhanaMsisdn(to) ?? to, message, detail: "Offline preview: connect Supabase to send real SMS" };
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body;

  // ---- Offline preview (no Supabase): simulate only ----
  if (!getServiceClient()) {
    switch (body.kind) {
      case "new_order":
        if (!body.order) return json({ error: "Order not found" }, 404);
        return json(simulated(body.ownerPhone || "(owner phone not set)", newOrderMessage(body.order)));
      case "out_for_delivery":
        if (!body.order) return json({ error: "Order not found" }, 404);
        return json(simulated(body.order.customer_phone, outForDeliveryMessage(body.order)));
      case "test":
        if (!body.to) return json({ error: "Missing 'to'" }, 400);
        return json(simulated(body.to, TEST_MESSAGE));
      default:
        return json({ error: "Unknown SMS kind" }, 400);
    }
  }

  // ---- Live: owner only ----
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;
  const { db } = auth;

  switch (body.kind) {
    case "out_for_delivery": {
      if (!body.orderId) return json({ error: "Order not found" }, 404);
      const { data: order } = await db.from("orders").select("*").eq("id", body.orderId).maybeSingle();
      if (!order) return json({ error: "Order not found" }, 404);
      return json(await sendArkeselSms(order.customer_phone, outForDeliveryMessage(order), "out_for_delivery"));
    }

    case "test": {
      if (!body.to) return json({ error: "Missing 'to'" }, 400);
      return json(await sendArkeselSms(body.to, TEST_MESSAGE, "test"));
    }

    case "new_order":
      return json({ error: "New-order alerts are sent automatically when an order is placed." }, 400);

    default:
      return json({ error: "Unknown SMS kind" }, 400);
  }
}
