import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { newOrderMessage, resolveOwnerPhone, sendArkeselSms, type SmsResult } from "./arkesel";
import type { Order } from "./types";

/** Texts Rami's about a confirmed order (pay-on-delivery orders right away, online orders once paid). */
export async function notifyOwnerOfOrder(order: Order): Promise<SmsResult | null> {
  const owner = await resolveOwnerPhone();
  return owner ? sendArkeselSms(owner, newOrderMessage(order), "new_order") : null;
}

export type MarkPaidResult =
  | { ok: true; order: Order; newlyPaid: boolean }
  | { ok: false; error: string; status: number };

/**
 * Marks an order paid after Paystack confirmed it. Idempotent: the app's confirm call and the
 * Paystack webhook can both arrive, but only the first one marks it paid and texts the owner.
 */
export async function markOrderPaid(db: SupabaseClient, orderId: string, reference: string, amountGhs: number): Promise<MarkPaidResult> {
  const { data: paid, error } = await db.rpc("mark_order_paid", { p_id: orderId, p_reference: reference, p_amount: amountGhs });
  if (error) {
    const low = /AMOUNT_TOO_LOW/.test(error.message);
    return { ok: false, error: low ? "The amount paid is less than the order total." : error.message, status: low ? 409 : 500 };
  }
  const newlyPaid = Boolean(paid && (paid as Order).id);
  if (newlyPaid) await notifyOwnerOfOrder(paid as Order);
  const { data: order, error: readErr } = await db.from("orders").select("*").eq("id", orderId).maybeSingle();
  if (readErr) return { ok: false, error: readErr.message, status: 500 };
  if (!order) return { ok: false, error: "Order not found", status: 404 };
  return { ok: true, order: order as Order, newlyPaid };
}

/** Email Paystack needs for each customer; customers without one get a phone-based address. */
export const paystackEmailFor = (msisdn: string) => `${msisdn}@customers.ramis.gh`;
