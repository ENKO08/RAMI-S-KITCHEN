/**
 * Rami's — Arkesel Ghana SMS API route (Next.js App Router)
 * POST /api/sms
 *
 *  { kind: "new_order", orderId }                    -> SMS to Rami's business phone
 *  { kind: "out_for_delivery", orderId, passcode }   -> SMS to the customer (admin only)
 *  { kind: "test", to, passcode }                    -> test SMS from the Admin console
 *
 * With Supabase connected, order details are loaded server-side by orderId, so this
 * endpoint can never be used to send arbitrary text to arbitrary numbers.
 * In localStorage demo mode (no Supabase), the order snapshot is sent in the body.
 */
import {
  newOrderMessage,
  outForDeliveryMessage,
  resolveOwnerPhone,
  sendArkeselSms,
} from "@/lib/arkesel";
import { checkPasscode, getServiceClient, json } from "@/lib/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = {
  kind?: "new_order" | "out_for_delivery" | "test";
  orderId?: string;
  passcode?: string;
  to?: string;
  ownerPhone?: string;
  order?: Parameters<typeof newOrderMessage>[0];
};

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body;
  const db = getServiceClient();

  // Load the order from Postgres when connected, otherwise trust the demo snapshot.
  async function loadOrder() {
    if (db) {
      if (!body.orderId) return null;
      const { data } = await db.from("orders").select("*").eq("id", body.orderId).maybeSingle();
      return data;
    }
    return body.order ?? null;
  }

  switch (body.kind) {
    case "new_order": {
      const order = await loadOrder();
      if (!order) return json({ error: "Order not found" }, 404);
      const owner = await resolveOwnerPhone(db ? null : body.ownerPhone);
      if (!owner)
        return json({
          status: "failed",
          to: "(owner phone not set)",
          message: newOrderMessage(order),
          detail: "Set the owner alert phone in Admin → SMS Alerts, or RAMIS_OWNER_PHONE on Vercel",
        });
      return json(await sendArkeselSms(owner, newOrderMessage(order), "new_order"));
    }

    case "out_for_delivery": {
      if (!checkPasscode(body.passcode)) return json({ error: "Unauthorized" }, 401);
      const order = await loadOrder();
      if (!order) return json({ error: "Order not found" }, 404);
      return json(await sendArkeselSms(order.customer_phone, outForDeliveryMessage(order), "out_for_delivery"));
    }

    case "test": {
      if (!checkPasscode(body.passcode)) return json({ error: "Unauthorized" }, 401);
      if (!body.to) return json({ error: "Missing 'to'" }, 400);
      return json(await sendArkeselSms(body.to, "Rami's SMS alerts are working. Akwaaba! - Rami's, Tamale", "test"));
    }

    default:
      return json({ error: "Unknown SMS kind" }, 400);
  }
}
