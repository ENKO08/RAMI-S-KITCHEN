import "server-only";
import { toGhanaMsisdn } from "./format";
import { getServiceClient } from "./server";

export type SmsKind = "new_order" | "out_for_delivery" | "test";

export interface SmsResult {
  status: "sent" | "simulated" | "failed";
  to: string;
  message: string;
  detail?: string;
}

const ARKESEL_URL = "https://sms.arkesel.com/api/v2/sms/send";

/**
 * Sends one SMS through Arkesel Ghana.
 * Without ARKESEL_API_KEY the message is "simulated" so previews and local dev never fail.
 */
export async function sendArkeselSms(rawTo: string, message: string, kind: SmsKind): Promise<SmsResult> {
  const to = toGhanaMsisdn(rawTo);
  if (!to) return { status: "failed", to: rawTo, message, detail: "Invalid Ghana phone number" };

  const apiKey = process.env.ARKESEL_API_KEY;
  let result: SmsResult;

  if (!apiKey) {
    result = { status: "simulated", to, message, detail: "ARKESEL_API_KEY not set — SMS simulated" };
  } else {
    try {
      const res = await fetch(ARKESEL_URL, {
        method: "POST",
        headers: { "api-key": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: (process.env.ARKESEL_SENDER_ID || "Ramis").slice(0, 11),
          message,
          recipients: [to],
        }),
        cache: "no-store",
      });
      const body = (await res.json().catch(() => ({}))) as { status?: string; message?: string };
      result =
        res.ok && body.status === "success"
          ? { status: "sent", to, message }
          : { status: "failed", to, message, detail: body.message || `Arkesel HTTP ${res.status}` };
    } catch (err) {
      result = { status: "failed", to, message, detail: err instanceof Error ? err.message : "Network error" };
    }
  }

  // Keep an audit trail in Supabase when it is connected.
  const db = getServiceClient();
  if (db) {
    await db.from("sms_log").insert({
      recipient: result.to,
      message: result.message,
      kind,
      status: result.status,
      detail: result.detail ?? null,
    });
  }
  return result;
}

/** Owner phone: env var first, then the number saved from the Admin console. */
export async function resolveOwnerPhone(fallback?: string | null): Promise<string | null> {
  if (process.env.RAMIS_OWNER_PHONE) return process.env.RAMIS_OWNER_PHONE;
  const db = getServiceClient();
  if (db) {
    const { data } = await db.from("app_settings").select("value").eq("key", "owner_phone").maybeSingle();
    if (data?.value) return data.value as string;
    return null;
  }
  return fallback ?? null;
}

interface OrderLike {
  id: string;
  customer_name: string;
  customer_phone: string;
  zone_label: string;
  landmark: string;
  total: number;
  payment_method: string;
  payment_status: string;
  items: { name: string; qty: number }[];
}

const ref = (id: string) => id.replace(/-/g, "").slice(-6).toUpperCase();

export function newOrderMessage(o: OrderLike): string {
  const lines = o.items.map((l) => `${l.qty}x ${l.name}`).join(", ");
  const pay =
    o.payment_method === "online"
      ? o.payment_status === "paid"
        ? "PAID online"
        : "Online - awaiting payment"
      : "Pay on delivery";
  return `RAMI'S NEW ORDER #${ref(o.id)}\n${o.customer_name} (${o.customer_phone})\n${lines}\nTotal GHS ${o.total} - ${pay}\n${o.zone_label}: ${o.landmark || "-"}`;
}

export function outForDeliveryMessage(o: Pick<OrderLike, "id" | "customer_name" | "total" | "payment_status">): string {
  const due = o.payment_status === "paid" ? "Already paid - thank you!" : `Please have GHS ${o.total} ready (cash or MoMo).`;
  return `Hi ${o.customer_name.split(" ")[0]}, your Rami's order #${ref(o.id)} is out for delivery and will reach you shortly. ${due} - Rami's, Tamale`;
}
