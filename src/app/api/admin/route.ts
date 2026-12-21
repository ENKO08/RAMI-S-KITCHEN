/**
 * POST /api/admin — every owner action goes through here. The caller must send a Supabase Auth
 * access token for a user listed in public.admins (see requireAdmin). Uses the Supabase secret
 * key, so orders, phone numbers and stock are never writable from the browser with the public key.
 */
import { PHOTO_BUCKET } from "@/lib/supabase";
import { requireAdmin, json } from "@/lib/server";
import { normalizeCode } from "@/lib/seed";
import type { Coupon, MenuItem, OrderStatus } from "@/lib/types";
import type { SupabaseClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = { action?: string; payload?: Record<string, unknown> };

const STATUSES: OrderStatus[] = ["new", "preparing", "out_for_delivery", "completed", "cancelled"];

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;
  const { db } = auth;
  const { action, payload = {} } = (await req.json().catch(() => ({}))) as Body;
  if (action === "verify") return json({ ok: true, email: auth.email });

  switch (action) {
    case "listAll": {
      // Put back stock held by online orders that were never paid (30 minutes).
      await db.rpc("release_stale_orders", { p_minutes: 30 });
      const [orders, sms, setting] = await Promise.all([
        db.from("orders").select("*").order("created_at", { ascending: false }).limit(200),
        db.from("sms_log").select("*").order("created_at", { ascending: false }).limit(100),
        db.from("app_settings").select("value").eq("key", "owner_phone").maybeSingle(),
      ]);
      if (orders.error) return json({ error: orders.error.message }, 500);
      return json({
        orders: orders.data,
        smsLog: (sms.data ?? []).map((s) => ({ ...s, to: s.recipient })),
        ownerPhone: process.env.RAMIS_OWNER_PHONE || setting.data?.value || "",
        ownerPhoneFromEnv: Boolean(process.env.RAMIS_OWNER_PHONE),
      });
    }

    case "adjustStock": {
      const { id, delta } = payload as { id: string; delta: number };
      const { data, error } = await db.rpc("adjust_stock", { p_id: id, p_delta: Math.trunc(delta) });
      if (error) return json({ error: error.message }, 500);
      return json({ item: data });
    }

    case "upsertItem": {
      const item = payload.item as Partial<MenuItem>;
      if (!item?.name || !item.category || typeof item.price !== "number") return json({ error: "Invalid item" }, 400);
      const row = {
        id: item.id,
        name: item.name,
        category: item.category,
        description: item.description ?? "",
        price: item.price,
        unit: item.unit ?? "",
        stock: Math.max(0, Math.trunc(item.stock ?? 0)),
        image_url: item.image_url ?? "",
        is_active: item.is_active ?? true,
        free_delivery: Boolean(item.free_delivery),
      };
      const { data, error } = await db.from("menu_items").upsert(row).select().single();
      if (error) return json({ error: error.message }, 500);
      return json({ item: data });
    }

    case "uploadPhoto": {
      const { id, dataUrl } = payload as { id: string; dataUrl: string };
      if (!id) return json({ error: "Missing item id" }, 400);
      const uploaded = await uploadDataUrl(db, id, dataUrl);
      if ("error" in uploaded) return json({ error: uploaded.error }, 400);
      const { data, error } = await db.from("menu_items").update({ image_url: uploaded.url }).eq("id", id).select().single();
      if (error) return json({ error: error.message }, 500);
      return json({ item: data });
    }

    case "setOrderStatus": {
      const { id, status } = payload as { id: string; status: OrderStatus };
      if (!STATUSES.includes(status)) return json({ error: "Invalid status" }, 400);
      const { data, error } = await db.from("orders").update({ status }).eq("id", id).select().single();
      if (error) return json({ error: error.message }, 500);
      return json({ order: data });
    }

    case "setPaymentStatus": {
      const { id, payment_status } = payload as { id: string; payment_status: "paid" | "pending" };
      if (payment_status !== "paid" && payment_status !== "pending") return json({ error: "Invalid payment status" }, 400);
      if (payment_status === "paid") {
        // Same path as a Paystack confirmation: moves "awaiting payment" orders into the kitchen queue.
        const { error: payErr } = await db.rpc("mark_order_paid", { p_id: id, p_reference: null, p_amount: null });
        if (payErr) return json({ error: payErr.message }, 500);
      }
      const { data, error } =
        payment_status === "paid"
          ? await db.from("orders").select("*").eq("id", id).single()
          : await db.from("orders").update({ payment_status }).eq("id", id).select().single();
      if (error) return json({ error: error.message }, 500);
      return json({ order: data });
    }

    case "setOwnerPhone": {
      const phone = String(payload.phone ?? "").trim();
      const { error } = await db.from("app_settings").upsert({ key: "owner_phone", value: phone });
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    case "listCoupons": {
      const { data, error } = await db.from("coupons").select("*").order("created_at", { ascending: false });
      if (error) return json({ error: error.message }, 500);
      return json({ coupons: data });
    }

    case "upsertCoupon": {
      const c = payload.coupon as Partial<Coupon>;
      const code = normalizeCode(String(c?.code ?? ""));
      const value = Number(c?.value);
      if (!/^[A-Z0-9_-]{3,24}$/.test(code)) return json({ error: "Codes are 3–24 letters or numbers, no spaces." }, 400);
      if (c.kind !== "percent" && c.kind !== "amount") return json({ error: "Choose percent or amount off." }, 400);
      if (!(value > 0) || (c.kind === "percent" && value > 100)) return json({ error: "Enter a valid discount." }, 400);
      const row = {
        code,
        kind: c.kind,
        value,
        min_subtotal: Math.max(0, Number(c.min_subtotal) || 0),
        active: c.active ?? true,
        expires_at: c.expires_at || null,
        max_uses: c.max_uses && c.max_uses > 0 ? Math.trunc(c.max_uses) : null,
      };
      const { data, error } = await db.from("coupons").upsert(row).select().single();
      if (error) return json({ error: error.message }, 500);
      return json({ coupon: data });
    }

    case "deleteCoupon": {
      const code = normalizeCode(String(payload.code ?? ""));
      const { error } = await db.from("coupons").delete().eq("code", code);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }

    case "importLocal": {
      const items = (payload.items as MenuItem[] | undefined) ?? [];
      if (items.length) {
        const rows = [];
        for (const { created_at: _c, ...rest } of items) {
          let image_url = rest.image_url ?? "";
          // Photos uploaded while offline are data: URLs — move them into Supabase Storage.
          if (image_url.startsWith("data:")) {
            const up = await uploadDataUrl(db, rest.id, image_url);
            image_url = "url" in up ? up.url : "";
          }
          rows.push({ ...rest, image_url });
        }
        const { error } = await db.from("menu_items").upsert(rows);
        if (error) return json({ error: error.message }, 500);
      }
      return json({ ok: true, imported: items.length });
    }

    default:
      return json({ error: "Unknown action" }, 400);
  }
}

async function uploadDataUrl(db: SupabaseClient, id: string, dataUrl: string): Promise<{ url: string } | { error: string }> {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl || "");
  if (!match) return { error: "Invalid image" };
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length > 4 * 1024 * 1024) return { error: "Image too large (max 4 MB)" };
  const ext = match[1].split("/")[1].replace("jpeg", "jpg");
  const path = `items/${id}-${Date.now()}.${ext}`;
  const up = await db.storage.from(PHOTO_BUCKET).upload(path, bytes, { contentType: match[1], upsert: true });
  if (up.error) return { error: up.error.message };
  return { url: db.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl };
}
