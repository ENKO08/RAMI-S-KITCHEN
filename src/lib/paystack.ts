import "server-only";

export interface PaystackVerification {
  ok: boolean;
  amountGhs: number;
  channel?: string;
  detail?: string;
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
      data?: { status?: string; amount?: number; currency?: string; channel?: string };
    };
    const ok = Boolean(body.status && body.data?.status === "success" && body.data?.currency === "GHS");
    return { ok, amountGhs: (body.data?.amount ?? 0) / 100, channel: body.data?.channel, detail: body.message };
  } catch (err) {
    return { ok: false, amountGhs: 0, detail: err instanceof Error ? err.message : "Network error" };
  }
}
