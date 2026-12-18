"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DELIVERY_ZONES, SEED_ITEMS, SEED_REVIEWS } from "./seed";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import { uid } from "./format";
import type { MenuItem, Order, OrderStatus, PaymentMethod, PaymentStatus, Review, SmsLogEntry } from "./types";

/* ------------------------------------------------------------------ */
/* localStorage helpers                                                */
/* ------------------------------------------------------------------ */

const KEY = {
  items: "ramis:v1:items",
  orders: "ramis:v1:orders",
  reviews: "ramis:v1:reviews",
  sms: "ramis:v1:sms",
  ownerPhone: "ramis:v1:ownerPhone",
  cart: "ramis:v1:cart",
  admin: "ramis:v1:adminSession",
} as const;

function load<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked (private mode) — keep working in memory */
  }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface CheckoutInput {
  customer_name: string;
  customer_phone: string;
  zone_id: string;
  landmark: string;
  payment_method: PaymentMethod;
  payment_reference: string | null;
  /** Only used in offline/demo mode where no server verification is possible. */
  demo_paid?: boolean;
}

interface RamisStore {
  mode: "local" | "supabase";
  ready: boolean;
  items: MenuItem[];
  reviews: Review[];
  // cart
  cart: Record<string, number>;
  setQty: (id: string, qty: number) => void;
  addToCart: (id: string) => void;
  clearCart: () => void;
  placeOrder: (input: CheckoutInput) => Promise<Order>;
  addReview: (r: Omit<Review, "id" | "created_at" | "verified">) => Promise<void>;
  // admin
  isAdmin: boolean;
  unlockAdmin: (pin: string) => Promise<boolean>;
  lockAdmin: () => void;
  orders: Order[];
  smsLog: SmsLogEntry[];
  ownerPhone: string;
  ownerPhoneFromEnv: boolean;
  refreshAdmin: () => Promise<void>;
  adjustStock: (id: string, delta: number) => Promise<void>;
  upsertItem: (item: MenuItem) => Promise<void>;
  uploadPhoto: (id: string, file: File) => Promise<void>;
  setOrderStatus: (id: string, status: OrderStatus) => Promise<SmsLogEntry | null>;
  setPaymentStatus: (id: string, status: PaymentStatus) => Promise<void>;
  setOwnerPhone: (phone: string) => Promise<void>;
  sendTestSms: (to: string) => Promise<SmsLogEntry>;
  importLocalToSupabase: () => Promise<number>;
}

const Ctx = createContext<RamisStore | null>(null);

export function useRamis() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useRamis must be used inside <RamisProvider>");
  return v;
}

/* ------------------------------------------------------------------ */
/* Image helper — resize before storing/uploading                      */
/* ------------------------------------------------------------------ */

export function resizeImage(file: File, maxSide: number, quality: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported image"));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/* ------------------------------------------------------------------ */
/* Provider                                                            */
/* ------------------------------------------------------------------ */

export function RamisProvider({ children }: { children: ReactNode }) {
  const mode: "local" | "supabase" = isSupabaseConfigured ? "supabase" : "local";
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState<MenuItem[]>(SEED_ITEMS);
  const [reviews, setReviews] = useState<Review[]>(SEED_REVIEWS);
  const [orders, setOrders] = useState<Order[]>([]);
  const [smsLog, setSmsLog] = useState<SmsLogEntry[]>([]);
  const [ownerPhone, setOwnerPhoneState] = useState("");
  const [ownerPhoneFromEnv, setOwnerPhoneFromEnv] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [adminPin, setAdminPin] = useState<string | null>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  /* ---------- initial load ---------- */
  useEffect(() => {
    setCart(load(KEY.cart, {}));
    const pin = typeof window !== "undefined" ? window.sessionStorage.getItem(KEY.admin) : null;
    if (pin) setAdminPin(pin);

    if (mode === "local") {
      setItems(migrateLocalItems(load(KEY.items, SEED_ITEMS)));
      setReviews(load(KEY.reviews, SEED_REVIEWS));
      setOrders(load(KEY.orders, []));
      setSmsLog(load(KEY.sms, []));
      setOwnerPhoneState(load(KEY.ownerPhone, ""));
      setReady(true);

      // Live updates across tabs (e.g. admin tab + storefront tab) in offline mode.
      const onStorage = (e: StorageEvent) => {
        if (e.key === KEY.items) setItems(migrateLocalItems(load(KEY.items, SEED_ITEMS)));
        if (e.key === KEY.orders) setOrders(load(KEY.orders, []));
        if (e.key === KEY.reviews) setReviews(load(KEY.reviews, SEED_REVIEWS));
        if (e.key === KEY.sms) setSmsLog(load(KEY.sms, []));
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    }

    // Supabase mode: show cached data instantly, then load + subscribe.
    const sb = getSupabase()!;
    setItems(migrateLocalItems(load(KEY.items, SEED_ITEMS)));
    let cancelled = false;

    (async () => {
      const [m, r] = await Promise.all([
        sb.from("menu_items").select("*").eq("is_active", true).order("created_at"),
        sb.from("reviews").select("*").order("created_at", { ascending: false }).limit(50),
      ]);
      if (cancelled) return;
      if (!m.error && m.data) {
        const next = m.data.map(normalizeItem);
        setItems(next);
        save(KEY.items, next);
      }
      if (!r.error && r.data) setReviews(r.data as Review[]);
      setReady(true);
    })();

    const channel = sb
      .channel("ramis-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "menu_items" }, (payload) => {
        setItems((prev) => {
          if (payload.eventType === "DELETE") return prev.filter((i) => i.id !== (payload.old as MenuItem).id);
          const row = normalizeItem(payload.new as MenuItem);
          if (!row.is_active) return prev.filter((i) => i.id !== row.id);
          const exists = prev.some((i) => i.id === row.id);
          const next = exists ? prev.map((i) => (i.id === row.id ? row : i)) : [...prev, row];
          save(KEY.items, next);
          return next;
        });
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "reviews" }, (payload) => {
        const row = payload.new as Review;
        setReviews((prev) => (prev.some((x) => x.id === row.id) ? prev : [row, ...prev]));
      })
      .subscribe();

    return () => {
      cancelled = true;
      sb.removeChannel(channel);
    };
  }, [mode]);

  /* ---------- persistence (local mode) ---------- */
  useEffect(() => {
    if (ready) save(KEY.cart, cart);
  }, [cart, ready]);

  const persistItems = useCallback(
    (updater: (prev: MenuItem[]) => MenuItem[]) => {
      setItems((prev) => {
        const next = updater(prev);
        save(KEY.items, next);
        return next;
      });
    },
    [],
  );

  const pushSms = useCallback((entry: SmsLogEntry) => {
    setSmsLog((prev) => {
      const next = [entry, ...prev].slice(0, 100);
      if (mode === "local") save(KEY.sms, next);
      return next;
    });
  }, [mode]);

  /* ---------- cart ---------- */
  const setQty = useCallback((id: string, qty: number) => {
    const item = itemsRef.current.find((i) => i.id === id);
    const max = item ? item.stock : 0;
    setCart((prev) => {
      const next = { ...prev };
      const q = Math.max(0, Math.min(max, Math.floor(qty)));
      if (q === 0) delete next[id];
      else next[id] = q;
      return next;
    });
  }, []);

  const addToCart = useCallback((id: string) => {
    setCart((prev) => {
      const item = itemsRef.current.find((i) => i.id === id);
      if (!item) return prev;
      const q = Math.min(item.stock, (prev[id] ?? 0) + 1);
      if (q <= 0) return prev;
      return { ...prev, [id]: q };
    });
  }, []);

  const clearCart = useCallback(() => setCart({}), []);

  // Keep cart within live stock when stock changes elsewhere.
  useEffect(() => {
    setCart((prev) => {
      let changed = false;
      const next: Record<string, number> = {};
      for (const [id, q] of Object.entries(prev)) {
        const item = items.find((i) => i.id === id);
        const capped = item ? Math.min(q, item.stock) : 0;
        if (capped !== q) changed = true;
        if (capped > 0) next[id] = capped;
      }
      return changed ? next : prev;
    });
  }, [items]);

  /* ---------- orders ---------- */
  const placeOrder = useCallback(
    async (input: CheckoutInput): Promise<Order> => {
      const lines = Object.entries(cart)
        .map(([item_id, qty]) => ({ item_id, qty }))
        .filter((l) => l.qty > 0);
      if (lines.length === 0) throw new Error("Your cart is empty");

      if (mode === "supabase") {
        const { order } = await postJson<{ order: Order; sms: SmsLogEntry | null }>("/api/orders", {
          ...input,
          items: lines,
        });
        // Optimistic stock update (Realtime will confirm).
        persistItems((prev) =>
          prev.map((i) => {
            const l = lines.find((x) => x.item_id === i.id);
            return l ? { ...i, stock: Math.max(0, i.stock - l.qty) } : i;
          }),
        );
        setCart({});
        return order;
      }

      // ---- local / offline mode ----
      const current = itemsRef.current;
      const zone = DELIVERY_ZONES.find((z) => z.id === input.zone_id);
      if (!zone) throw new Error("Choose a delivery zone");
      const orderLines = lines.map((l) => {
        const item = current.find((i) => i.id === l.item_id);
        if (!item || item.stock < l.qty) throw new Error(`Sorry, ${item?.name ?? "an item"} just sold out. Please update your cart.`);
        return { item_id: item.id, name: item.name, price: item.price, qty: l.qty };
      });
      const subtotal = orderLines.reduce((s, l) => s + l.price * l.qty, 0);
      const order: Order = {
        id: uid(),
        customer_name: input.customer_name.trim(),
        customer_phone: input.customer_phone.trim(),
        zone_id: zone.id,
        zone_label: zone.label,
        delivery_fee: zone.fee,
        landmark: input.landmark.trim(),
        items: orderLines,
        subtotal,
        total: subtotal + zone.fee,
        payment_method: input.payment_method,
        payment_status: input.payment_method === "online" && (input.demo_paid || input.payment_reference) ? "paid" : "pending",
        payment_reference: input.payment_reference,
        status: "new",
        created_at: new Date().toISOString(),
      };

      persistItems((prev) =>
        prev.map((i) => {
          const l = orderLines.find((x) => x.item_id === i.id);
          return l ? { ...i, stock: Math.max(0, i.stock - l.qty) } : i;
        }),
      );
      setOrders((prev) => {
        const next = [order, ...prev];
        save(KEY.orders, next);
        return next;
      });
      setCart({});

      // Fire the owner SMS alert (simulated if Arkesel isn't configured or API routes are unavailable).
      const message = `RAMI'S NEW ORDER #${order.id.replace(/-/g, "").slice(-6).toUpperCase()}`;
      const ownerPhoneNow = load(KEY.ownerPhone, "");
      postJson<{ status: SmsLogEntry["status"]; to: string; message: string; detail?: string }>("/api/sms", {
        kind: "new_order",
        order,
        ownerPhone: ownerPhoneNow,
      })
        .then((r) => pushSms({ id: uid(), kind: "new_order", to: r.to, message: r.message, status: r.status, detail: r.detail, created_at: new Date().toISOString() }))
        .catch((e: Error) =>
          pushSms({
            id: uid(),
            kind: "new_order",
            to: ownerPhoneNow || "(owner phone not set)",
            message,
            status: "simulated",
            detail: e.message,
            created_at: new Date().toISOString(),
          }),
        );

      return order;
    },
    [cart, mode, persistItems, pushSms],
  );

  /* ---------- reviews ---------- */
  const addReview = useCallback(
    async (r: Omit<Review, "id" | "created_at" | "verified">) => {
      if (mode === "supabase") {
        const sb = getSupabase()!;
        const { data, error } = await sb.from("reviews").insert(r).select().single();
        if (error) throw new Error(error.message);
        setReviews((prev) => (prev.some((x) => x.id === data.id) ? prev : [data as Review, ...prev]));
        return;
      }
      const review: Review = { ...r, id: uid("rev-"), verified: Boolean(r.order_id), created_at: new Date().toISOString() };
      setReviews((prev) => {
        const next = [review, ...prev];
        save(KEY.reviews, next);
        return next;
      });
    },
    [mode],
  );

  /* ---------- admin ---------- */
  const admin = useCallback(
    <T,>(action: string, payload: Record<string, unknown> = {}) => postJson<T>("/api/admin", { passcode: adminPin, action, payload }),
    [adminPin],
  );

  const unlockAdmin = useCallback(async (pin: string) => {
    let ok = false;
    try {
      const r = await postJson<{ ok: boolean }>("/api/admin", { passcode: pin, action: "verify" });
      ok = r.ok;
    } catch (e) {
      // If the API is unreachable (static preview) fall back to the public demo PIN check.
      const unauthorized = e instanceof Error && /passcode/i.test(e.message);
      // Only in offline preview: once Supabase is connected the server check is the only way in.
      if (!unauthorized && mode === "local") ok = pin === (process.env.NEXT_PUBLIC_ADMIN_PASSCODE || "1702");
    }
    if (ok) {
      setAdminPin(pin);
      window.sessionStorage.setItem(KEY.admin, pin);
    }
    return ok;
  }, [mode]);

  const lockAdmin = useCallback(() => {
    setAdminPin(null);
    window.sessionStorage.removeItem(KEY.admin);
  }, []);

  const refreshAdmin = useCallback(async () => {
    if (!adminPin) return;
    if (mode === "local") {
      setOrders(load(KEY.orders, []));
      setSmsLog(load(KEY.sms, []));
      return;
    }
    const r = await admin<{ orders: Order[]; smsLog: SmsLogEntry[]; ownerPhone: string; ownerPhoneFromEnv: boolean }>("listAll");
    setOrders(r.orders.map(normalizeOrder));
    setSmsLog(r.smsLog);
    setOwnerPhoneState(r.ownerPhone);
    setOwnerPhoneFromEnv(r.ownerPhoneFromEnv);
  }, [admin, adminPin, mode]);

  // Poll orders while the console is unlocked in Supabase mode (orders are private, so no anon Realtime).
  useEffect(() => {
    if (!adminPin || mode !== "supabase") return;
    refreshAdmin().catch(() => undefined);
    const t = window.setInterval(() => refreshAdmin().catch(() => undefined), 10000);
    return () => window.clearInterval(t);
  }, [adminPin, mode, refreshAdmin]);

  const adjustStock = useCallback(
    async (id: string, delta: number) => {
      persistItems((prev) => prev.map((i) => (i.id === id ? { ...i, stock: Math.max(0, i.stock + delta) } : i)));
      if (mode === "supabase") await admin("adjustStock", { id, delta });
    },
    [admin, mode, persistItems],
  );

  const upsertItem = useCallback(
    async (item: MenuItem) => {
      if (mode === "supabase") {
        const { item: saved } = await admin<{ item: MenuItem }>("upsertItem", { item });
        item = normalizeItem(saved);
      }
      persistItems((prev) => (prev.some((i) => i.id === item.id) ? prev.map((i) => (i.id === item.id ? item : i)) : [...prev, item]));
    },
    [admin, mode, persistItems],
  );

  const uploadPhoto = useCallback(
    async (id: string, file: File) => {
      if (mode === "supabase") {
        const dataUrl = await resizeImage(file, 1600, 0.85);
        const { item } = await admin<{ item: MenuItem }>("uploadPhoto", { id, dataUrl });
        persistItems((prev) => prev.map((i) => (i.id === id ? normalizeItem(item) : i)));
        return;
      }
      // Offline: keep a compressed copy in localStorage.
      const dataUrl = await resizeImage(file, 900, 0.78);
      persistItems((prev) => prev.map((i) => (i.id === id ? { ...i, image_url: dataUrl } : i)));
    },
    [admin, mode, persistItems],
  );

  const setOrderStatus = useCallback(
    async (id: string, status: OrderStatus): Promise<SmsLogEntry | null> => {
      const order = orders.find((o) => o.id === id);
      if (!order) return null;
      if (mode === "supabase") await admin("setOrderStatus", { id, status });
      setOrders((prev) => {
        const next = prev.map((o) => (o.id === id ? { ...o, status } : o));
        if (mode === "local") save(KEY.orders, next);
        return next;
      });

      if (status !== "out_for_delivery") return null;
      const now = new Date().toISOString();
      try {
        const r = await postJson<{ status: SmsLogEntry["status"]; to: string; message: string; detail?: string }>("/api/sms", {
          kind: "out_for_delivery",
          passcode: adminPin,
          orderId: id,
          order: { ...order, status },
        });
        const entry: SmsLogEntry = { id: uid(), kind: "out_for_delivery", to: r.to, message: r.message, status: r.status, detail: r.detail, created_at: now };
        pushSms(entry);
        return entry;
      } catch (e) {
        const entry: SmsLogEntry = {
          id: uid(),
          kind: "out_for_delivery",
          to: order.customer_phone,
          message: `Hi ${order.customer_name.split(" ")[0]}, your Rami's order is out for delivery.`,
          status: "failed",
          detail: e instanceof Error ? e.message : "SMS failed",
          created_at: now,
        };
        pushSms(entry);
        return entry;
      }
    },
    [admin, adminPin, mode, orders, pushSms],
  );

  const setPaymentStatus = useCallback(
    async (id: string, payment_status: PaymentStatus) => {
      if (mode === "supabase") await admin("setPaymentStatus", { id, payment_status });
      setOrders((prev) => {
        const next = prev.map((o) => (o.id === id ? { ...o, payment_status } : o));
        if (mode === "local") save(KEY.orders, next);
        return next;
      });
    },
    [admin, mode],
  );

  const setOwnerPhone = useCallback(
    async (phone: string) => {
      if (mode === "supabase") await admin("setOwnerPhone", { phone });
      else save(KEY.ownerPhone, phone);
      setOwnerPhoneState(phone);
    },
    [admin, mode],
  );

  const sendTestSms = useCallback(
    async (to: string) => {
      const now = new Date().toISOString();
      let entry: SmsLogEntry;
      try {
        const r = await postJson<{ status: SmsLogEntry["status"]; to: string; message: string; detail?: string }>("/api/sms", {
          kind: "test",
          passcode: adminPin,
          to,
        });
        entry = { id: uid(), kind: "test", to: r.to, message: r.message, status: r.status, detail: r.detail, created_at: now };
      } catch (e) {
        entry = { id: uid(), kind: "test", to, message: "Rami's SMS alerts test", status: "failed", detail: e instanceof Error ? e.message : "Failed", created_at: now };
      }
      pushSms(entry);
      return entry;
    },
    [adminPin, pushSms],
  );

  const importLocalToSupabase = useCallback(async () => {
    const localItems = migrateLocalItems(load<MenuItem[]>(KEY.items, SEED_ITEMS));
    const r = await admin<{ imported: number }>("importLocal", { items: localItems });
    return r.imported;
  }, [admin]);

  const value = useMemo<RamisStore>(
    () => ({
      mode,
      ready,
      items,
      reviews,
      cart,
      setQty,
      addToCart,
      clearCart,
      placeOrder,
      addReview,
      isAdmin: Boolean(adminPin),
      unlockAdmin,
      lockAdmin,
      orders,
      smsLog,
      ownerPhone,
      ownerPhoneFromEnv,
      refreshAdmin,
      adjustStock,
      upsertItem,
      uploadPhoto,
      setOrderStatus,
      setPaymentStatus,
      setOwnerPhone,
      sendTestSms,
      importLocalToSupabase,
    }),
    [
      mode, ready, items, reviews, cart, setQty, addToCart, clearCart, placeOrder, addReview, adminPin, unlockAdmin, lockAdmin,
      orders, smsLog, ownerPhone, ownerPhoneFromEnv, refreshAdmin, adjustStock, upsertItem, uploadPhoto, setOrderStatus,
      setPaymentStatus, setOwnerPhone, sendTestSms, importLocalToSupabase,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Swap the old placeholder stock photos saved by earlier preview builds for the current seed photos. */
function migrateLocalItems(list: MenuItem[]): MenuItem[] {
  return list.map((i) => {
    if (!i.image_url.startsWith("https://images.unsplash.com/")) return i;
    const seed = SEED_ITEMS.find((s) => s.id === i.id);
    return seed ? { ...i, image_url: seed.image_url } : i;
  });
}

/* Postgres numeric columns arrive as strings — normalise. */
function normalizeItem(i: MenuItem): MenuItem {
  return { ...i, price: Number(i.price), stock: Number(i.stock) };
}
function normalizeOrder(o: Order): Order {
  return { ...o, subtotal: Number(o.subtotal), total: Number(o.total), delivery_fee: Number(o.delivery_fee) };
}
