/**
 * POST /api/coupons — { code, subtotal } → the discount a coupon gives, for the cart preview.
 * The real check happens again inside place_order() when the order is saved.
 */
import { couponDiscount, normalizeCode } from "@/lib/seed";
import { getServiceClient, json } from "@/lib/server";
import type { Coupon } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const db = getServiceClient();
  if (!db) return json({ error: "Supabase is not configured on the server" }, 503);
  const b = (await req.json().catch(() => ({}))) as { code?: string; subtotal?: number };
  const code = normalizeCode(String(b.code ?? "")).slice(0, 24);
  const subtotal = Number(b.subtotal) || 0;
  if (code.length < 3) return json({ error: "Enter a coupon code." }, 400);

  const { data, error } = await db.from("coupons").select("*").eq("code", code).maybeSingle();
  if (error) return json({ error: error.message }, 500);
  const coupon = data ? ({ ...data, value: Number(data.value), min_subtotal: Number(data.min_subtotal) } as Coupon) : null;
  const r = couponDiscount(coupon, subtotal);
  if ("error" in r) return json({ error: r.error }, 404);
  // Only what the cart needs to show the discount; usage counts stay private.
  return json({ code, kind: coupon!.kind, value: coupon!.value, min_subtotal: coupon!.min_subtotal, discount: r.discount });
}
