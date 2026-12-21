"use client";

import { useEffect, useMemo, useState } from "react";
import { Banknote, CheckCircle2, CreditCard, Loader2, MapPin, Minus, PackageSearch, Plus, ShoppingBag, Smartphone, Store, Tag, Trash2, Truck, X } from "lucide-react";
import { useRamis } from "@/lib/store";
import { DELIVERY_ZONES, deliveryFeeFor } from "@/lib/seed";
import { cedis, shortId, toGhanaMsisdn, uid } from "@/lib/format";
import type { Order, PaymentMethod, PaymentRequest } from "@/lib/types";
import { Modal, ProductImage, Stars, inputCls } from "./ui";

/* ---------------- Paystack inline (MTN MoMo, Telecel Cash, AT Money, Card) ---------------- */

interface PaystackPopup {
  setup(opts: {
    key: string;
    email: string;
    amount: number;
    currency: string;
    ref: string;
    channels?: string[];
    metadata?: Record<string, unknown>;
    callback: (res: { reference: string }) => void;
    onClose: () => void;
  }): { openIframe: () => void };
}
declare global {
  interface Window {
    PaystackPop?: PaystackPopup;
  }
}

const PAYSTACK_KEY = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;

function loadPaystack(): Promise<PaystackPopup> {
  return new Promise((resolve, reject) => {
    if (window.PaystackPop) return resolve(window.PaystackPop);
    const s = document.createElement("script");
    s.src = "https://js.paystack.co/v1/inline.js";
    s.onload = () => (window.PaystackPop ? resolve(window.PaystackPop) : reject(new Error("Paystack failed to load")));
    s.onerror = () => reject(new Error("Could not reach Paystack. Check your connection or choose Pay on Delivery."));
    document.body.appendChild(s);
  });
}

/**
 * Opens Paystack for an order the server has already saved. The amount and email come from the
 * server, and metadata.order_id ties the payment to the order so /api/orders/confirm and the
 * Paystack webhook can both confirm it. Each attempt gets a fresh reference.
 */
function payWithPaystack(payment: PaymentRequest, phone: string, name: string): Promise<string> {
  return loadPaystack().then(
    (Pop) =>
      new Promise<string>((resolve, reject) => {
        Pop.setup({
          key: PAYSTACK_KEY!,
          email: payment.email,
          amount: Math.round(payment.amount * 100),
          currency: payment.currency,
          ref: `RAMIS-${shortId(payment.order_id)}-${Date.now().toString(36).toUpperCase()}`,
          channels: ["mobile_money", "card"],
          metadata: { order_id: payment.order_id, customer_name: name, phone, source: "website" },
          callback: (res) => resolve(res.reference),
          onClose: () => reject(new Error("Payment window closed before completing.")),
        }).openIframe();
      }),
  );
}

/* ---------------- Cart drawer ---------------- */

export function CartDrawer({ onClose, onPlaced }: { onClose: () => void; onPlaced: (o: Order) => void }) {
  const { items, cart, setQty, placeOrder, confirmPayment, cancelPendingOrder, clearCart, checkCoupon, mode } = useRamis();
  // Live online payments need the Paystack key; the offline preview simulates them.
  const onlineAvailable = mode === "local" || Boolean(PAYSTACK_KEY);
  const [step, setStep] = useState<"cart" | "checkout">("cart");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [zoneId, setZoneId] = useState(DELIVERY_ZONES[0].id);
  const [landmark, setLandmark] = useState("");
  const [pay, setPay] = useState<PaymentMethod>("on_delivery");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoMomo, setDemoMomo] = useState(false);
  const [notes, setNotes] = useState("");
  const [couponOpen, setCouponOpen] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  /** Online order already saved on the server, waiting for Paystack. */
  const [pending, setPending] = useState<{ order: Order; payment: PaymentRequest } | null>(null);

  const lines = useMemo(
    () =>
      Object.entries(cart)
        .map(([id, qty]) => ({ item: items.find((i) => i.id === id)!, qty }))
        .filter((l) => l.item),
    [cart, items],
  );
  const zone = DELIVERY_ZONES.find((z) => z.id === zoneId)!;
  const subtotal = lines.reduce((s, l) => s + l.item.price * l.qty, 0);
  const hasFreeDelivery = lines.some((l) => l.item.free_delivery);
  const hasPackage = lines.some((l) => l.item.category === "packages");
  const fee = deliveryFeeFor(zone, lines.map((l) => l.item));
  const discount = coupon ? coupon.discount : 0;
  const total = subtotal - discount + fee;

  // Re-check the coupon whenever the basket changes (minimum spend, percent of a new subtotal).
  useEffect(() => {
    if (!coupon) return;
    let live = true;
    checkCoupon(coupon.code, subtotal)
      .then((r) => live && (r.discount !== coupon.discount) && setCoupon(r))
      .catch((e: Error) => {
        if (!live) return;
        setCoupon(null);
        setCouponMsg(e.message);
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  const applyCoupon = async () => {
    setCouponBusy(true);
    setCouponMsg(null);
    try {
      setCoupon(await checkCoupon(couponInput, subtotal));
      setCouponOpen(false);
    } catch (e) {
      setCoupon(null);
      setCouponMsg(e instanceof Error ? e.message : "That coupon can't be used.");
    } finally {
      setCouponBusy(false);
    }
  };
  const count = lines.reduce((s, l) => s + l.qty, 0);

  const validate = () => {
    if (!name.trim()) return "Please enter your name.";
    if (!toGhanaMsisdn(phone)) return "Please enter a valid Ghana phone number (e.g. 024 123 4567).";
    if (zone.id !== "pickup" && landmark.trim().length < 3) return "Please add a Tamale landmark or house number so our rider can find you.";
    return null;
  };

  const details = () => ({ customer_name: name, customer_phone: phone, zone_id: zoneId, landmark, payment_method: pay, coupon_code: coupon?.code ?? null, notes });

  /** Live online checkout: save the order, open Paystack, then have the server verify the payment. */
  const payOnline = async () => {
    let p = pending;
    if (!p) {
      const placed = await placeOrder(details());
      if (!placed.payment) return onPlaced(placed.order);
      p = { order: placed.order, payment: placed.payment };
      setPending(p);
    }
    let reference: string;
    try {
      reference = await payWithPaystack(p.payment, phone, name);
    } catch (e) {
      // Order stays saved (stock held for 30 minutes) so the customer can try again or cancel.
      setError(e instanceof Error ? e.message : "Payment was not completed.");
      return;
    }
    setPending(null);
    try {
      const { order } = await confirmPayment(p.order.id, reference);
      onPlaced(order);
    } catch {
      // Paid, but this device couldn't reach us. The Paystack webhook confirms the order anyway.
      clearCart();
      onPlaced({ ...p.order, payment_reference: reference });
    }
  };

  const submit = async (opts: { reference?: string | null; demoPaid?: boolean } = {}) => {
    const v = validate();
    if (v) return setError(v);
    setError(null);
    setBusy(true);
    try {
      if (mode === "supabase" && pay === "online") {
        await payOnline();
        return;
      }
      if (pending) {
        // Switched to pay on delivery: release the unpaid online order first.
        await cancelPendingOrder(pending.order.id).catch(() => undefined);
        setPending(null);
      }
      if (pay === "online" && !opts.demoPaid) {
        // Offline preview: show a simulated MoMo prompt so the flow can be tested end-to-end.
        setDemoMomo(true);
        return;
      }
      const { order } = await placeOrder({ ...details(), payment_reference: opts.reference ?? null, demo_paid: opts.demoPaid });
      onPlaced(order);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Something went wrong. Please try again.";
      if (coupon && /coupon/i.test(msg)) setCoupon(null);
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  const cancelPending = async () => {
    if (!pending) return;
    setBusy(true);
    await cancelPendingOrder(pending.order.id).catch(() => undefined);
    setPending(null);
    setError(null);
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Your order">
      <div className="animate-fade-in absolute inset-0 bg-stone-950/60 backdrop-blur-sm" onClick={onClose} />
      <aside className="animate-slide-in-right absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-stone-50 shadow-2xl">
        <div className="kente-bar h-1" />
        <header className="flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4">
          <div>
            <h2 className="font-serif text-xl font-semibold">{step === "cart" ? "Your order" : "Tamale checkout"}</h2>
            <p className="text-xs text-stone-500">{count} item{count === 1 ? "" : "s"} • {cedis(subtotal)}</p>
          </div>
          <button onClick={onClose} className="rounded-full p-2 hover:bg-stone-100" aria-label="Close cart">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {lines.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-stone-500">
              <ShoppingBag className="h-12 w-12 text-stone-300" />
              <p className="mt-3 font-serif text-lg text-stone-700">Your basket is empty</p>
              <p className="text-sm">Add some sobolo or a plate of fried rice to get started.</p>
            </div>
          ) : step === "cart" ? (
            <ul className="space-y-3">
              {lines.map(({ item, qty }) => (
                <li key={item.id} className="flex gap-3 rounded-2xl bg-white p-3 ring-1 ring-stone-200">
                  <ProductImage src={item.image_url} alt={item.name} category={item.category} className="h-20 w-20 shrink-0 rounded-xl" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className="truncate font-semibold leading-tight">{item.name}</p>
                    <p className="text-xs text-stone-500">{item.unit} • {cedis(item.price)}</p>
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <div className="flex items-center rounded-full ring-1 ring-stone-300">
                        <button onClick={() => setQty(item.id, qty - 1)} className="p-1.5 text-stone-700 hover:text-stone-900" aria-label="Decrease">
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-7 text-center text-sm font-semibold tabular-nums">{qty}</span>
                        <button
                          onClick={() => setQty(item.id, qty + 1)}
                          disabled={qty >= item.stock}
                          className="p-1.5 text-stone-700 hover:text-stone-900 disabled:text-stone-300"
                          aria-label="Increase"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                      <span className="text-sm font-bold">{cedis(item.price * qty)}</span>
                      <button onClick={() => setQty(item.id, 0)} className="p-1 text-stone-400 hover:text-red-600" aria-label={`Remove ${item.name}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {qty >= item.stock && <p className="mt-1 text-[11px] font-medium text-amber-700">Max available: {item.stock}</p>}
                  </div>
                </li>
              ))}
              {hasFreeDelivery && (
                <li className="flex items-center gap-2 rounded-2xl bg-amber-50 px-3 py-2.5 text-sm font-medium text-amber-900 ring-1 ring-amber-200">
                  <Truck className="h-4 w-4 shrink-0" /> Your plan comes with free delivery on this whole order.
                </li>
              )}
            </ul>
          ) : (
            <form
              className="space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <fieldset className="space-y-3">
                <legend className="mb-2 text-sm font-semibold text-stone-900">Your details</legend>
                <input className={inputCls} placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                <input
                  className={inputCls}
                  placeholder="Phone (e.g. 024 123 4567)"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                />
              </fieldset>

              <fieldset>
                <legend className="mb-2 text-sm font-semibold text-stone-900">Delivery zone (Tamale only)</legend>
                <div className="space-y-2">
                  {DELIVERY_ZONES.map((z) => (
                    <label
                      key={z.id}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm ring-1 transition ${
                        zoneId === z.id ? "bg-emerald-50 ring-2 ring-emerald-600" : "bg-white ring-stone-200 hover:ring-stone-400"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <input type="radio" name="zone" className="accent-emerald-700" checked={zoneId === z.id} onChange={() => setZoneId(z.id)} />
                        {z.id === "pickup" ? <Store className="h-4 w-4 text-stone-500" /> : <MapPin className="h-4 w-4 text-stone-500" />}
                        {z.label}
                      </span>
                      <span className="font-semibold">
                        {z.fee === 0 ? "Free" : hasFreeDelivery ? <><s className="font-normal text-stone-400">{cedis(z.fee)}</s> Free</> : cedis(z.fee)}
                      </span>
                    </label>
                  ))}
                </div>
                <input
                  className={`${inputCls} mt-3`}
                  placeholder={zoneId === "pickup" ? "Pickup note (optional)" : "Landmark / house number (e.g. Near Kalpohin Police Station, H/No. KP 24)"}
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                />
              </fieldset>

              <fieldset>
                <legend className="mb-2 text-sm font-semibold text-stone-900">{hasPackage ? "Plan details & notes" : "Order note (optional)"}</legend>
                <textarea
                  className={`${inputCls} min-h-20`}
                  maxLength={300}
                  placeholder={
                    hasPackage
                      ? "Flavours and delivery days, e.g. 3 sobolo + 2 mango, deliver Mon–Fri around 10 am, start next Monday"
                      : "Anything we should know? e.g. less pepper, call when you arrive"
                  }
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </fieldset>

              <fieldset>
                <legend className="mb-2 text-sm font-semibold text-stone-900">Payment</legend>
                <div className="grid gap-2">
                  {onlineAvailable && (
                    <PayOption
                      active={pay === "online"}
                      onClick={() => setPay("online")}
                      Icon={Smartphone}
                      title="MoMo / Card Online"
                      body="MTN MoMo, Telecel Cash, AT Money or Visa/Mastercard via Paystack."
                    />
                  )}
                  <PayOption
                    active={pay === "on_delivery"}
                    onClick={() => setPay("on_delivery")}
                    Icon={Banknote}
                    title={zoneId === "pickup" ? "Pay on Pickup" : "Pay on Delivery"}
                    body="Cash or MoMo at the door / counter."
                  />
                </div>
              </fieldset>
            </form>
          )}
        </div>

        {lines.length > 0 && (
          <footer className="border-t border-stone-200 bg-white px-5 py-4">
            <div className="mb-3">
              {coupon ? (
                <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 ring-1 ring-emerald-200">
                  <span className="flex items-center gap-2 font-semibold"><Tag className="h-4 w-4" /> {coupon.code} applied</span>
                  <button type="button" onClick={() => { setCoupon(null); setCouponInput(""); }} className="text-xs font-semibold underline">Remove</button>
                </div>
              ) : couponOpen ? (
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    applyCoupon();
                  }}
                >
                  <input
                    className={`${inputCls} uppercase`}
                    placeholder="Coupon code"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    autoFocus
                    aria-label="Coupon code"
                  />
                  <button disabled={couponBusy || !couponInput.trim()} className="flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 text-sm font-semibold text-white disabled:opacity-50">
                    {couponBusy && <Loader2 className="h-4 w-4 animate-spin" />} Apply
                  </button>
                </form>
              ) : (
                <button type="button" onClick={() => setCouponOpen(true)} className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline">
                  <Tag className="h-4 w-4" /> Add coupon code
                </button>
              )}
              {couponMsg && !coupon && <p className="mt-1.5 text-xs text-red-600">{couponMsg}</p>}
            </div>
            {(step === "checkout" || coupon) && (
              <dl className="mb-3 space-y-1 text-sm">
                <div className="flex justify-between text-stone-600"><dt>Subtotal</dt><dd>{cedis(subtotal)}</dd></div>
                {coupon && <div className="flex justify-between text-emerald-700"><dt>Coupon {coupon.code}</dt><dd>− {cedis(discount)}</dd></div>}
                {step === "checkout" && (
                  <div className="flex justify-between text-stone-600"><dt>{zone.id === "pickup" ? "Store pickup" : "Delivery"}</dt><dd>{fee === 0 ? "Free" : cedis(fee)}</dd></div>
                )}
                {step === "checkout" && <div className="flex justify-between pt-1 text-base font-bold"><dt>Total</dt><dd>{cedis(total)}</dd></div>}
              </dl>
            )}
            {error && <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            {pending && step === "checkout" && !busy && (
              <div className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Order <strong>#{shortId(pending.order.id)}</strong> is saved and waiting for payment. Tap Pay to try again
                {" "}or{" "}
                <button type="button" onClick={cancelPending} className="font-semibold underline">cancel it</button>.
              </div>
            )}
            {step === "cart" ? (
              <button onClick={() => setStep("checkout")} className="w-full rounded-full bg-stone-900 py-3.5 font-semibold text-white transition hover:bg-stone-800">
                Checkout • {cedis(subtotal - discount)}
              </button>
            ) : (
              <div className="flex gap-2">
                <button onClick={() => setStep("cart")} className="rounded-full px-5 py-3.5 font-semibold text-stone-700 ring-1 ring-stone-300 hover:bg-stone-50">
                  Back
                </button>
                <button
                  onClick={() => submit()}
                  disabled={busy}
                  className="flex flex-1 items-center justify-center gap-2 rounded-full bg-emerald-700 py-3.5 font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {pay === "online" ? `Pay ${cedis(total)}` : `Place order • ${cedis(total)}`}
                </button>
              </div>
            )}
            {mode === "local" && step === "checkout" && (
              <p className="mt-2 text-center text-[11px] text-stone-400">Preview mode: orders are saved on this device until Supabase is connected.</p>
            )}
          </footer>
        )}
      </aside>

      {demoMomo && (
        <Modal onClose={() => setDemoMomo(false)} label="Mobile money prompt">
          <div className="p-6 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <CreditCard className="h-7 w-7" />
            </span>
            <h3 className="mt-4 font-serif text-xl font-semibold">Approve {cedis(total)} on your phone</h3>
            <p className="mt-2 text-sm text-stone-600">
              In production, Paystack sends a MoMo prompt to <strong>{phone}</strong> (MTN MoMo, Telecel Cash, AT Money) or opens a secure card form.
              Paystack keys aren&apos;t configured yet, so this is a test payment.
            </p>
            <div className="mt-6 flex gap-2">
              <button onClick={() => setDemoMomo(false)} className="flex-1 rounded-full py-3 font-semibold ring-1 ring-stone-300">Cancel</button>
              <button
                onClick={() => {
                  setDemoMomo(false);
                  submit({ reference: `DEMO-${uid().slice(0, 8).toUpperCase()}`, demoPaid: true });
                }}
                className="flex-1 rounded-full bg-emerald-700 py-3 font-semibold text-white"
              >
                Simulate approval
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function PayOption({ active, onClick, Icon, title, body }: { active: boolean; onClick: () => void; Icon: typeof Banknote; title: string; body: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-start gap-3 rounded-xl p-3.5 text-left ring-1 transition ${active ? "bg-emerald-50 ring-2 ring-emerald-600" : "bg-white ring-stone-200 hover:ring-stone-400"}`}
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${active ? "bg-emerald-700 text-white" : "bg-stone-100 text-stone-600"}`}>
        <Icon className="h-5 w-5" />
      </span>
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs text-stone-500">{body}</span>
      </span>
    </button>
  );
}

/* ---------------- Post-purchase feedback ---------------- */

export function FeedbackModal({ order, onClose }: { order: Order; onClose: () => void }) {
  const { addReview } = useRamis();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const area = order.zone_id === "pickup" ? "Tamale (Pickup)" : order.zone_label.split(" / ")[0];

  return (
    <Modal onClose={onClose} label="Order placed">
      <div className="kente-bar h-1.5" />
      <div className="p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-7 w-7" />
          </span>
          <div>
            <h3 className="font-serif text-2xl font-semibold leading-tight">Medaase, {order.customer_name.split(" ")[0]}!</h3>
            <p className="mt-1 text-sm text-stone-600">
              Order <strong>#{shortId(order.id)}</strong> is in. Rami&apos;s kitchen has been alerted by SMS and will start preparing it now.
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-2xl bg-stone-50 p-4 text-sm ring-1 ring-stone-200">
          <ul className="space-y-1">
            {order.items.map((l) => (
              <li key={l.item_id} className="flex justify-between"><span>{l.qty} × {l.name}</span><span>{cedis(l.price * l.qty)}</span></li>
            ))}
            {!!order.discount && (
              <li className="flex justify-between text-emerald-700"><span>Coupon {order.coupon_code}</span><span>− {cedis(order.discount)}</span></li>
            )}
            <li className="flex justify-between text-stone-500"><span>{order.zone_label}</span><span>{order.delivery_fee ? cedis(order.delivery_fee) : "Free"}</span></li>
          </ul>
          <div className="mt-2 flex justify-between border-t border-stone-200 pt-2 font-bold"><span>Total</span><span>{cedis(order.total)}</span></div>
          <p className="mt-2 text-xs font-medium">
            {order.payment_method === "online"
              ? order.payment_status === "paid"
                ? <span className="text-emerald-700">✓ Paid online (MoMo / Card)</span>
                : <span className="text-amber-700">Online payment awaiting confirmation</span>
              : <span className="text-stone-600">Pay {cedis(order.total)} on {order.zone_id === "pickup" ? "pickup" : "delivery"} (cash or MoMo)</span>}
          </p>
        </div>
        <a href="/orders" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline">
          <PackageSearch className="h-4 w-4" /> Track this order (order no. {shortId(order.id)})
        </a>

        {state === "done" ? (
          <p className="mt-6 rounded-2xl bg-emerald-50 p-4 text-center text-sm font-medium text-emerald-800">Thank you for the review! It&apos;s now live on our page.</p>
        ) : (
          <form
            className="mt-6"
            onSubmit={async (e) => {
              e.preventDefault();
              setState("saving");
              setError(null);
              try {
                await addReview({ customer_name: order.customer_name, area, rating, comment: comment.trim(), order_id: order.id });
                setState("done");
              } catch (err) {
                setError(err instanceof Error ? err.message : "Could not save review");
                setState("idle");
              }
            }}
          >
            <p className="text-sm font-semibold">How was ordering from Rami&apos;s?</p>
            <div className="mt-2"><Stars value={rating} onChange={setRating} size="h-8 w-8" /></div>
            <textarea
              className={`${inputCls} mt-3 min-h-24`}
              placeholder="Tell other Tamale customers what you ordered and how it went…"
              maxLength={600}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={onClose} className="flex-1 rounded-full py-3 font-semibold text-stone-700 ring-1 ring-stone-300">Maybe later</button>
              <button type="submit" disabled={state === "saving"} className="flex-1 rounded-full bg-stone-900 py-3 font-semibold text-white disabled:opacity-60">
                {state === "saving" ? "Posting…" : "Post review"}
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
