"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DELIVERY_ZONES, SEED_COUPONS, SEED_ITEMS, SEED_REVIEWS, couponDiscount, deliveryFeeFor, normalizeCode } from "./seed";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import { shortId, toGhanaMsisdn, uid } from "./format";
import type { Coupon, MenuItem, Order, OrderStatus, PaymentMethod, PaymentRequest, PaymentStatus, Review, SmsLogEntry, TrackedOrder } from "./types";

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
  coupons: "ramis:v1:coupons",
  /** Orders placed on this device (id + phone), for "Track my order". */
  myOrders: "ramis:v1:myOrders",
} as const;

export interface DeviceOrder {
  id: string;
  phone: string;
  created_at: string;
}

function rememberOrder(o: Order) {
  const list = load<DeviceOrder[]>(KEY.myOrders, []).filter((x) => x.id !== o.id);
  save(KEY.myOrders, [{ id: o.id, phone: o.customer_phone, created_at: o.created_at }, ...list].slice(0, 30));
}

const toTracked = (o: Order): TrackedOrder => ({
  id: o.id,
  status: o.status,
  payment_method: o.payment_method,
  payment_status: o.payment_status,
  items: o.items,
  zone_label: o.zone_label,
  delivery_fee: Number(o.delivery_fee),
  discount: Number(o.discount ?? 0),
  total: Number(o.total),
  created_at: o.created_at,
});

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

async function postJson<T>(url: string, body: unknown, headers: Record<string, string> = {}): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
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
  coupon_code?: string | null;
  notes?: string;
  /** Only used in offline/demo mode where no server verification is possible. */
  payment_reference?: string | null;
  demo_paid?: boolean;
}

/** An online order comes back with a payment request; the cart is kept until it's paid. */
export interface PlacedOrder {
  order: Order;
  payment: PaymentRequest | null;
}

interface RamisStore {
  mode: "local" | "supabase";
  ready: boolean;
  items: MenuItem[];
  reviews: Review[];
  // cart
  cart: Record<string, number>;
  setQty: (id: string, qty: number) => void;
  /** Adds qty (default 1), capped at live stock. */
  addToCart: (id: string, qty?: number) => void;
  clearCart: () => void;
  placeOrder: (input: CheckoutInput) => Promise<PlacedOrder>;
  /** After Paystack reports success: the server verifies the payment and confirms the order. */
  confirmPayment: (orderId: string, reference: string) => Promise<{ order: Order; confirmed: boolean }>;
  /** Cancel an online order that wasn't paid, so its stock goes back on the menu. */
  cancelPendingOrder: (orderId: string) => Promise<void>;
  addReview: (r: Omit<Review, "id" | "created_at" | "verified">) => Promise<void>;
  /** Checks a coupon against a subtotal. Throws with a customer-friendly message if it can't be used. */
  checkCoupon: (code: string, subtotal: number) => Promise<{ code: string; discount: number }>;
  /** Orders placed on this device, with their latest status. */
  trackMyOrders: () => Promise<TrackedOrder[]>;
  /** Find one order by its 6-character number and the phone used to order. */
  lookupOrder: (phone: string, code: string) => Promise<TrackedOrder>;
  // admin
  isAdmin: boolean;
  adminEmail: string | null;
  /** Owner sign-in. Live: Supabase Auth email + password. Offline preview: demo PIN. Returns an error message or null. */
  unlockAdmin: (email: string, password: string) => Promise<string | null>;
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
  coupons: Coupon[];
  refreshCoupons: () => Promise<void>;
  upsertCoupon: (c: Coupon) => Promise<void>;
  deleteCoupon: (code: string) => Promise<void>;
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
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  /* ---------- initial load ---------- */
  useEffect(() => {
    setCart(load(KEY.cart, {}));
    if (mode === "local" && window.sessionStorage.getItem(KEY.admin) === "demo") setIsAdmin(true);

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

  const addToCart = useCallback((id: string, qty = 1) => {
    setCart((prev) => {
      const item = itemsRef.current.find((i) => i.id === id);
      if (!item) return prev;
      const q = Math.min(item.stock, (prev[id] ?? 0) + Math.max(1, Math.floor(qty)));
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
    async (input: CheckoutInput): Promise<PlacedOrder> => {
      const lines = Object.entries(cart)
        .map(([item_id, qty]) => ({ item_id, qty }))
        .filter((l) => l.qty > 0);
      if (lines.length === 0) throw new Error("Your cart is empty");

      if (mode === "supabase") {
        const { order, payment } = await postJson<{ order: Order; payment: PaymentRequest | null }>("/api/orders", {
          customer_name: input.customer_name,
          customer_phone: input.customer_phone,
          zone_id: input.zone_id,
          landmark: input.landmark,
          payment_method: input.payment_method,
          coupon_code: input.coupon_code || undefined,
          notes: input.notes || undefined,
          items: lines,
        });
        rememberOrder(order);
        // Optimistic stock update (Realtime will confirm).
        persistItems((prev) =>
          prev.map((i) => {
            const l = lines.find((x) => x.item_id === i.id);
            return l ? { ...i, stock: Math.max(0, i.stock - l.qty) } : i;
          }),
        );
        // Online orders keep the cart until Paystack confirms, so the customer can retry or cancel.
        if (!payment) setCart({});
        return { order: normalizeOrder(order), payment };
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
      const fee = deliveryFeeFor(zone, orderLines.map((l) => current.find((i) => i.id === l.item_id)!));
      let discount = 0;
      let couponCode: string | null = null;
      if (input.coupon_code) {
        const all = load<Coupon[]>(KEY.coupons, SEED_COUPONS);
        const c = all.find((x) => x.code === normalizeCode(input.coupon_code!));
        const r = couponDiscount(c, subtotal);
        if ("error" in r) throw new Error(r.error);
        discount = r.discount;
        couponCode = c!.code;
        const next = all.map((x) => (x.code === c!.code ? { ...x, uses: x.uses + 1 } : x));
        save(KEY.coupons, next);
        setCoupons(next);
      }
      const order: Order = {
        id: uid(),
        customer_name: input.customer_name.trim(),
        customer_phone: input.customer_phone.trim(),
        zone_id: zone.id,
        zone_label: zone.label,
        delivery_fee: fee,
        landmark: input.landmark.trim(),
        items: orderLines,
        subtotal,
        discount,
        coupon_code: couponCode,
        notes: (input.notes ?? "").trim().slice(0, 300),
        total: subtotal - discount + fee,
        payment_method: input.payment_method,
        payment_status: input.payment_method === "online" && (input.demo_paid || input.payment_reference) ? "paid" : "pending",
        payment_reference: input.payment_reference ?? null,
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
      rememberOrder(order);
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

      return { order, payment: null };
    },
    [cart, mode, persistItems, pushSms],
  );

  const confirmPayment = useCallback(async (orderId: string, reference: string) => {
    const r = await postJson<{ order: Order; confirmed: boolean }>("/api/orders/confirm", { order_id: orderId, reference });
    setCart({});
    return { order: normalizeOrder(r.order), confirmed: r.confirmed };
  }, []);

  const cancelPendingOrder = useCallback(async (orderId: string) => {
    await postJson<{ cancelled: boolean }>("/api/orders/cancel", { order_id: orderId });
  }, []);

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

  /* ---------- coupons + order tracking (customers) ---------- */
  const checkCoupon = useCallback(
    async (code: string, subtotal: number) => {
      const c = normalizeCode(code);
      if (!c) throw new Error("Enter a coupon code.");
      if (mode === "supabase") {
        const r = await postJson<{ code: string; discount: number }>("/api/coupons", { code: c, subtotal });
        return { code: r.code, discount: r.discount };
      }
      const r = couponDiscount(load<Coupon[]>(KEY.coupons, SEED_COUPONS).find((x) => x.code === c), subtotal);
      if ("error" in r) throw new Error(r.error);
      return { code: c, discount: r.discount };
    },
    [mode],
  );

  const trackMyOrders = useCallback(async (): Promise<TrackedOrder[]> => {
    const mine = load<DeviceOrder[]>(KEY.myOrders, []);
    if (!mine.length) return [];
    if (mode === "local") {
      const all = load<Order[]>(KEY.orders, []);
      return mine.map((m) => all.find((o) => o.id === m.id)).filter((o): o is Order => Boolean(o)).map(toTracked);
    }
    const r = await postJson<{ orders: TrackedOrder[] }>("/api/orders/track", { orders: mine.map(({ id, phone }) => ({ id, phone })) });
    return r.orders.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [mode]);

  const lookupOrder = useCallback(
    async (phone: string, code: string): Promise<TrackedOrder> => {
      if (mode === "supabase") {
        const r = await postJson<{ orders: TrackedOrder[] }>("/api/orders/track", { phone, code });
        return r.orders[0];
      }
      const want = code.replace(/[^0-9a-z]/gi, "").toUpperCase();
      const msisdn = toGhanaMsisdn(phone);
      const o = load<Order[]>(KEY.orders, []).find((x) => shortId(x.id) === want && msisdn && toGhanaMsisdn(x.customer_phone) === msisdn);
      if (!o) throw new Error("We couldn't find that order. Check the order number and phone, or call us.");
      return toTracked(o);
    },
    [mode],
  );

  /* ---------- admin (owner login) ---------- */
  /** Live mode: the signed-in owner's Supabase access token (refreshed automatically by supabase-js). */
  const authHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const sb = getSupabase();
    if (!sb) return {};
    const { data } = await sb.auth.getSession();
    return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
  }, []);

  const admin = useCallback(
    async <T,>(action: string, payload: Record<string, unknown> = {}) => postJson<T>("/api/admin", { action, payload }, await authHeaders()),
    [authHeaders],
  );

  // Restore an owner session after a reload, and drop admin access when it ends.
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    let cancelled = false;
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session || cancelled) return;
      try {
        const r = await postJson<{ ok: boolean; email: string }>("/api/admin", { action: "verify" }, { Authorization: `Bearer ${data.session.access_token}` });
        if (!cancelled && r.ok) {
          setIsAdmin(true);
          setAdminEmail(r.email);
        }
      } catch {
        /* not an owner, or session expired: stay signed out of the console */
      }
    });
    const { data: sub } = sb.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setIsAdmin(false);
        setAdminEmail(null);
      }
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const unlockAdmin = useCallback(
    async (email: string, password: string): Promise<string | null> => {
      const sb = getSupabase();
      if (!sb) {
        // Offline preview only: nothing real is behind this console.
        if (password !== "1702") return "Incorrect demo PIN.";
        setIsAdmin(true);
        window.sessionStorage.setItem(KEY.admin, "demo");
        return null;
      }
      const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (error || !data.session) return error?.message === "Invalid login credentials" ? "Wrong email or password." : error?.message || "Sign-in failed.";
      try {
        const r = await postJson<{ ok: boolean; email: string }>("/api/admin", { action: "verify" }, { Authorization: `Bearer ${data.session.access_token}` });
        setIsAdmin(r.ok);
        setAdminEmail(r.email);
        return null;
      } catch (e) {
        await sb.auth.signOut();
        return e instanceof Error ? e.message : "This account can't open the owner console.";
      }
    },
    [],
  );

  const lockAdmin = useCallback(() => {
    setIsAdmin(false);
    setAdminEmail(null);
    window.sessionStorage.removeItem(KEY.admin);
    getSupabase()?.auth.signOut().catch(() => undefined);
  }, []);

  const refreshAdmin = useCallback(async () => {
    if (!isAdmin) return;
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
  }, [admin, isAdmin, mode]);

  // Poll orders while the console is unlocked in Supabase mode (orders are private, so no anon Realtime).
  useEffect(() => {
    if (!isAdmin || mode !== "supabase") return;
    refreshAdmin().catch(() => undefined);
    const t = window.setInterval(() => refreshAdmin().catch(() => undefined), 10000);
    return () => window.clearInterval(t);
  }, [isAdmin, mode, refreshAdmin]);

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
        const r = await postJson<{ status: SmsLogEntry["status"]; to: string; message: string; detail?: string }>(
          "/api/sms",
          { kind: "out_for_delivery", orderId: id, order: { ...order, status } },
          await authHeaders(),
        );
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
    [admin, authHeaders, mode, orders, pushSms],
  );

  const setPaymentStatus = useCallback(
    async (id: string, payment_status: PaymentStatus) => {
      if (mode === "supabase") await admin("setPaymentStatus", { id, payment_status });
      setOrders((prev) => {
        const next = prev.map((o) =>
          o.id !== id
            ? o
            : { ...o, payment_status, status: payment_status === "paid" && (o.status === "awaiting_payment" || o.status === "cancelled") ? "new" as const : o.status },
        );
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
        const r = await postJson<{ status: SmsLogEntry["status"]; to: string; message: string; detail?: string }>(
          "/api/sms",
          { kind: "test", to },
          await authHeaders(),
        );
        entry = { id: uid(), kind: "test", to: r.to, message: r.message, status: r.status, detail: r.detail, created_at: now };
      } catch (e) {
        entry = { id: uid(), kind: "test", to, message: "Rami's SMS alerts test", status: "failed", detail: e instanceof Error ? e.message : "Failed", created_at: now };
      }
      pushSms(entry);
      return entry;
    },
    [authHeaders, pushSms],
  );

  const importLocalToSupabase = useCallback(async () => {
    const localItems = migrateLocalItems(load<MenuItem[]>(KEY.items, SEED_ITEMS));
    const r = await admin<{ imported: number }>("importLocal", { items: localItems });
    return r.imported;
  }, [admin]);

  const refreshCoupons = useCallback(async () => {
    if (mode === "local") return setCoupons(load(KEY.coupons, SEED_COUPONS));
    const r = await admin<{ coupons: Coupon[] }>("listCoupons");
    setCoupons(r.coupons.map((c) => ({ ...c, value: Number(c.value), min_subtotal: Number(c.min_subtotal) })));
  }, [admin, mode]);

  const upsertCoupon = useCallback(
    async (c: Coupon) => {
      const coupon = { ...c, code: normalizeCode(c.code) };
      if (mode === "supabase") {
        await admin("upsertCoupon", { coupon });
        return refreshCoupons();
      }
      const all = load<Coupon[]>(KEY.coupons, SEED_COUPONS);
      const next = all.some((x) => x.code === coupon.code) ? all.map((x) => (x.code === coupon.code ? { ...coupon, uses: x.uses } : x)) : [coupon, ...all];
      save(KEY.coupons, next);
      setCoupons(next);
    },
    [admin, mode, refreshCoupons],
  );

  const deleteCoupon = useCallback(
    async (code: string) => {
      if (mode === "supabase") {
        await admin("deleteCoupon", { code });
        return refreshCoupons();
      }
      const next = load<Coupon[]>(KEY.coupons, SEED_COUPONS).filter((x) => x.code !== code);
      save(KEY.coupons, next);
      setCoupons(next);
    },
    [admin, mode, refreshCoupons],
  );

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
      confirmPayment,
      cancelPendingOrder,
      isAdmin,
      adminEmail,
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
      checkCoupon,
      trackMyOrders,
      lookupOrder,
      coupons,
      refreshCoupons,
      upsertCoupon,
      deleteCoupon,
    }),
    [
      mode, ready, items, reviews, cart, setQty, addToCart, clearCart, placeOrder, confirmPayment, cancelPendingOrder, addReview, isAdmin, adminEmail, unlockAdmin, lockAdmin,
      orders, smsLog, ownerPhone, ownerPhoneFromEnv, refreshAdmin, adjustStock, upsertItem, uploadPhoto, setOrderStatus,
      setPaymentStatus, setOwnerPhone, sendTestSms, importLocalToSupabase, checkCoupon, trackMyOrders, lookupOrder,
      coupons, refreshCoupons, upsertCoupon, deleteCoupon,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Swap the old placeholder stock photos saved by earlier preview builds for the current seed photos. */
function migrateLocalItems(list: MenuItem[]): MenuItem[] {
  // Builds saved before "Packages & Plans" existed: add the starter packages once.
  const missing = list.some((i) => i.category === "packages") ? [] : SEED_ITEMS.filter((s) => s.category === "packages");
  return [...list, ...missing].map((i) => {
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
  return { ...o, subtotal: Number(o.subtotal), total: Number(o.total), delivery_fee: Number(o.delivery_fee), discount: Number(o.discount ?? 0) };
}
