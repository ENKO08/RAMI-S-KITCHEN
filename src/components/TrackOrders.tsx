"use client";

import { useCallback, useEffect, useState } from "react";
import { Bike, CheckCircle2, ChefHat, Clock, CreditCard, Loader2, PackageSearch, RefreshCw, Search, XCircle } from "lucide-react";
import { useRamis } from "@/lib/store";
import { cedis, shortId, timeAgo } from "@/lib/format";
import type { OrderStatus, TrackedOrder } from "@/lib/types";
import { inputCls } from "./ui";

const STEPS: { status: OrderStatus; label: string; Icon: typeof Clock }[] = [
  { status: "new", label: "Received", Icon: Clock },
  { status: "preparing", label: "Preparing", Icon: ChefHat },
  { status: "out_for_delivery", label: "On the way", Icon: Bike },
  { status: "completed", label: "Delivered", Icon: CheckCircle2 },
];

export default function TrackOrders() {
  const { trackMyOrders, lookupOrder, ready } = useRamis();
  const [mine, setMine] = useState<TrackedOrder[] | null>(null);
  const [found, setFound] = useState<TrackedOrder | null>(null);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      setMine(await trackMyOrders());
    } catch {
      setMine((m) => m ?? []);
    } finally {
      setRefreshing(false);
    }
  }, [trackMyOrders]);

  // Load this device's orders, then keep their status fresh while the page is open.
  useEffect(() => {
    if (!ready) return;
    refresh();
    const t = window.setInterval(refresh, 30000);
    return () => window.clearInterval(t);
  }, [ready, refresh]);

  return (
    <main className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
      <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-emerald-700"><PackageSearch className="h-4 w-4" /> Track order</p>
      <h1 className="mt-1 font-serif text-4xl font-semibold tracking-tight">Where&apos;s my order?</h1>

      <form
        className="mt-8 rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          setFound(null);
          try {
            setFound(await lookupOrder(phone, code));
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not find that order.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <p className="font-semibold">Look up an order</p>
        <p className="text-sm text-stone-500">Use the 6-character order number on your receipt and the phone number you ordered with.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <input className={`${inputCls} font-mono uppercase`} placeholder="Order no. (e.g. 4F2A9C)" value={code} onChange={(e) => setCode(e.target.value)} maxLength={8} aria-label="Order number" />
          <input className={inputCls} placeholder="Phone (024 123 4567)" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" aria-label="Phone number" />
          <button disabled={busy || !code.trim() || !phone.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Track
          </button>
        </div>
        {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      </form>

      {found && <div className="mt-6"><OrderTracker order={found} /></div>}

      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-semibold">Orders from this device</h2>
          {mine && mine.length > 0 && (
            <button onClick={refresh} className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900">
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} /> Refresh
            </button>
          )}
        </div>
        {mine === null ? (
          <p className="mt-4 flex items-center gap-2 text-sm text-stone-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
        ) : mine.length === 0 ? (
          <p className="mt-4 rounded-3xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">
            Orders you place on this phone or computer will show here. <a href="/#menu" className="font-semibold text-emerald-700 hover:underline">Start an order</a>
          </p>
        ) : (
          <div className="mt-4 space-y-4">{mine.map((o) => <OrderTracker key={o.id} order={o} />)}</div>
        )}
      </section>
    </main>
  );
}

function OrderTracker({ order: o }: { order: TrackedOrder }) {
  const idx = STEPS.findIndex((s) => s.status === o.status);
  const cancelled = o.status === "cancelled";
  const awaiting = o.status === "awaiting_payment";
  return (
    <article className="rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-mono text-sm font-semibold">#{shortId(o.id)}</p>
          <p className="text-xs text-stone-500">{timeAgo(o.created_at)} • {o.zone_label}</p>
        </div>
        <p className="font-serif text-xl font-semibold">{cedis(o.total)}</p>
      </header>

      {cancelled ? (
        <p className="mt-4 flex items-center gap-2 rounded-xl bg-stone-100 px-3 py-2 text-sm text-stone-600"><XCircle className="h-4 w-4" /> Cancelled: the online payment wasn&apos;t completed, so nothing was charged.</p>
      ) : awaiting ? (
        <p className="mt-4 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900"><CreditCard className="h-4 w-4" /> Waiting for your MoMo / card payment to be confirmed.</p>
      ) : (
        <ol className="mt-5 grid grid-cols-4 gap-1" aria-label="Order progress">
          {STEPS.map((s, i) => {
            const done = i <= idx;
            return (
              <li key={s.status} className="flex flex-col items-center text-center" aria-current={i === idx ? "step" : undefined}>
                <span className="relative flex w-full items-center justify-center">
                  {i > 0 && <span className={`absolute right-1/2 top-1/2 h-1 w-full -translate-y-1/2 ${i <= idx ? "bg-emerald-600" : "bg-stone-200"}`} />}
                  <span className={`relative flex h-9 w-9 items-center justify-center rounded-full ${done ? "bg-emerald-600 text-white" : "bg-stone-200 text-stone-500"} ${i === idx ? "ring-4 ring-emerald-600/20" : ""}`}>
                    <s.Icon className="h-4 w-4" />
                  </span>
                </span>
                <span className={`mt-2 text-xs font-semibold ${done ? "text-stone-900" : "text-stone-400"}`}>{s.label}</span>
              </li>
            );
          })}
        </ol>
      )}

      <ul className="mt-5 space-y-1 rounded-2xl bg-stone-50 p-3 text-sm">
        {o.items.map((l) => (
          <li key={l.item_id} className="flex justify-between"><span>{l.qty} × {l.name}</span><span className="text-stone-600">{cedis(l.price * l.qty)}</span></li>
        ))}
        {o.discount > 0 && <li className="flex justify-between text-emerald-700"><span>Coupon</span><span>− {cedis(o.discount)}</span></li>}
        <li className="flex justify-between text-stone-500"><span>Delivery</span><span>{o.delivery_fee ? cedis(o.delivery_fee) : "Free"}</span></li>
      </ul>
      <p className="mt-2 text-xs text-stone-500">
        {o.payment_status === "paid" ? "Paid" : o.payment_method === "online" ? "Online payment pending" : "Pay on delivery / pickup"}
      </p>
    </article>
  );
}
