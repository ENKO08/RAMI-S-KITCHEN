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
const HUBTEL_URL = "https://smsc.hubtel.com/v1/messages/send";

type Provider = "arkesel" | "hubtel" | null;

/**
 * Which SMS gateway to use. SMS_PROVIDER ("arkesel" or "hubtel") wins if set;
 * otherwise the first one with keys is used. No keys at all = simulated mode.
 */
function activeProvider(): Provider {
  const forced = (process.env.SMS_PROVIDER || "").toLowerCase();
  const hasArkesel = Boolean(process.env.ARKESEL_API_KEY);
  const hasHubtel = Boolean(process.env.HUBTEL_CLIENT_ID && process.env.HUBTEL_CLIENT_SECRET);
  if (forced === "hubtel" && hasHubtel) return "hubtel";
  if (forced === "arkesel" && hasArkesel) return "arkesel";
  if (hasArkesel) return "arkesel";
  if (hasHubtel) return "hubtel";
  return null;
}

async function viaArkesel(to: string, message: string): Promise<SmsResult> {
  const res = await fetch(ARKESEL_URL, {
    method: "POST",
    headers: { "api-key": process.env.ARKESEL_API_KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({
      sender: (process.env.ARKESEL_SENDER_ID || "Ramis").slice(0, 11),
      message,
      recipients: [to],
    }),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as { status?: string; message?: string };
  return res.ok && body.status === "success"
    ? { status: "sent", to, message, detail: "Arkesel" }
    : { status: "failed", to, message, detail: `Arkesel: ${body.message || `HTTP ${res.status}`}` };
}

async function viaHubtel(to: string, message: string): Promise<SmsResult> {
  const auth = Buffer.from(`${process.env.HUBTEL_CLIENT_ID}:${process.env.HUBTEL_CLIENT_SECRET}`).toString("base64");
  const res = await fetch(HUBTEL_URL, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      From: (process.env.HUBTEL_SENDER_ID || "Ramis").slice(0, 11),
      To: to,
      Content: message,
    }),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as { message?: string; Message?: string };
  return res.ok
    ? { status: "sent", to, message, detail: "Hubtel" }
    : { status: "failed", to, message, detail: `Hubtel: ${body.message || body.Message || `HTTP ${res.status}`}` };
}

/**
 * Sends one SMS through Arkesel or Hubtel (whichever has keys on Vercel).
 * Without any keys the message is "simulated" so previews and local dev never fail.
 */
export async function sendArkeselSms(rawTo: string, message: string, kind: SmsKind): Promise<SmsResult> {
  const to = toGhanaMsisdn(rawTo);
  if (!to) return { status: "failed", to: rawTo, message, detail: "Invalid Ghana phone number" };

  const provider = activeProvider();
  let result: SmsResult;

  if (!provider) {
    result = { status: "simulated", to, message, detail: "No SMS keys set (ARKESEL_API_KEY or HUBTEL_CLIENT_ID/SECRET) — SMS simulated" };
  } else {
    try {
      result = provider === "hubtel" ? await viaHubtel(to, message) : await viaArkesel(to, message);
    } catch (err) {
      result = { status: "failed", to, message, detail: `${provider === "hubtel" ? "Hubtel" : "Arkesel"}: ${err instanceof Error ? err.message : "Network error"}` };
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
  coupon_code?: string | null;
  notes?: string;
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
  return `RAMI'S NEW ORDER #${ref(o.id)}\n${o.customer_name} (${o.customer_phone})\n${lines}\nTotal GHS ${o.total} - ${pay}\n${o.zone_label}: ${o.landmark || "-"}${o.coupon_code ? `\nCoupon ${o.coupon_code}` : ""}${o.notes ? `\nNote: ${o.notes}` : ""}`;
}

export function outForDeliveryMessage(o: Pick<OrderLike, "id" | "customer_name" | "total" | "payment_status">): string {
  const due = o.payment_status === "paid" ? "Already paid - thank you!" : `Please have GHS ${o.total} ready (cash or MoMo).`;
  return `Hi ${o.customer_name.split(" ")[0]}, your Rami's order #${ref(o.id)} is out for delivery and will reach you shortly. ${due} - Rami's, Tamale`;
}
