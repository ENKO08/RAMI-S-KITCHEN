import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export interface PaystackVerification {
  ok: boolean;
  /** Paystack's own status: success, failed, abandoned, ongoing, pending, … */
  status?: string;
  amountGhs: number;
  reference?: string;
  /** The order id we put in the transaction metadata at checkout. */
  orderId?: string;
  channel?: string;
  detail?: string;
}

/** Paystack returns metadata as an object, but older integrations may send it as a JSON string. */
export function metadataOrderId(metadata: unknown): string | undefined {
  let m = metadata;
  if (typeof m === "string") {
    try {
      m = JSON.parse(m);
    } catch {
      return undefined;
    }
  }
  const id = m && typeof m === "object" ? (m as Record<string, unknown>).order_id : undefined;
  return typeof id === "string" ? id : undefined;
}

/** Verifies a Paystack transaction reference server-side (MTN MoMo, Telecel Cash, AT Money, Card). */
export async function verifyPaystack(reference: string): Promise<PaystackVerification> {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) return { ok: false, amountGhs: 0, detail: "PAYSTACK_SECRET_KEY not set" };
  try {
    const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${secret}` },
      cache: "no-store",
    });
    const body = (await res.json()) as {
      status?: boolean;
      message?: string;
      data?: { status?: string; amount?: number; currency?: string; channel?: string; reference?: string; metadata?: unknown };
    };
    const ok = Boolean(body.status && body.data?.status === "success" && body.data?.currency === "GHS");
    return {
      ok,
      status: body.data?.status,
      amountGhs: (body.data?.amount ?? 0) / 100,
      reference: body.data?.reference,
      orderId: metadataOrderId(body.data?.metadata),
      channel: body.data?.channel,
      detail: body.message,
    };
  } catch (err) {
    return { ok: false, amountGhs: 0, detail: err instanceof Error ? err.message : "Network error" };
  }
}

/** Checks the x-paystack-signature header: HMAC-SHA512 of the raw body with the secret key. */
export function isValidPaystackSignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret || !signature) return false;
  const expected = createHmac("sha512", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}
