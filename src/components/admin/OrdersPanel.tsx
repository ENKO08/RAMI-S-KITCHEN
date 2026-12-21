"use client";

import { useState } from "react";
import { Banknote, Bike, ChefHat, CircleCheck, CreditCard, MapPin, Phone, RefreshCw } from "lucide-react";
import { useRamis } from "@/lib/store";
import { cedis, shortId, timeAgo } from "@/lib/format";
import type { Order, OrderStatus } from "@/lib/types";

const STATUS_STYLE: Record<OrderStatus, string> = {
  awaiting_payment: "bg-stone-200 text-stone-700",
  cancelled: "bg-stone-100 text-stone-500 line-through",
  new: "bg-red-100 text-red-700",
  preparing: "bg-amber-100 text-amber-800",
  out_for_delivery: "bg-sky-100 text-sky-800",
  completed: "bg-emerald-100 text-emerald-800",
};
const STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: "Awaiting payment",
  cancelled: "Cancelled (unpaid)",
  new: "New",
  preparing: "Preparing",
  out_for_delivery: "Out for Delivery",
  completed: "Completed",
};

/** Orders the kitchen still has to deal with (unpaid online orders are shown, but flagged). */
export const isOpenOrder = (o: Order) => o.status !== "completed" && o.status !== "cancelled";
/** Orders that count as sales: not cancelled, and online ones only once paid. */
const isRealSale = (o: Order) => o.status !== "cancelled" && o.status !== "awaiting_payment";

export default function OrdersPanel() {
  const { orders, refreshAdmin, mode } = useRamis();
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [refreshing, setRefreshing] = useState(false);
  const list = filter === "open" ? orders.filter(isOpenOrder) : orders;
  const today = orders.filter((o) => isRealSale(o) && new Date(o.created_at).toDateString() === new Date().toDateString());
  const revenue = today.reduce((s, o) => s + o.total, 0);

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Orders today" value={String(today.length)} />
        <Stat label="Revenue today" value={cedis(revenue)} />
        <Stat label="Open orders" value={String(orders.filter((o) => isOpenOrder(o) && o.status !== "awaiting_payment").length)} />
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <div className="flex gap-1 rounded-full bg-stone-200/70 p-1 text-sm font-semibold">
          {(["open", "all"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-4 py-1.5 ${filter === f ? "bg-white shadow" : "text-stone-600"}`}>
              {f === "open" ? "Open" : "All orders"}
            </button>
          ))}
        </div>
        <button
          onClick={async () => {
            setRefreshing(true);
            await refreshAdmin().catch(() => undefined);
            setRefreshing(false);
          }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} /> {mode === "supabase" ? "Auto-refreshes every 10s" : "Refresh"}
        </button>
      </div>

      {list.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-stone-300 p-10 text-center text-stone-500">
          <p className="font-serif text-lg text-stone-700">No {filter === "open" ? "open " : ""}orders yet</p>
          <p className="mt-1 text-sm">New orders from across Tamale will appear here instantly.</p>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {list.map((o) => <OrderCard key={o.id} order={o} />)}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-stone-200">
      <p className="text-xs font-medium text-stone-500">{label}</p>
      <p className="mt-1 font-serif text-2xl font-semibold">{value}</p>
    </div>
  );
}

function OrderCard({ order: o }: { order: Order }) {
  const { setOrderStatus, setPaymentStatus } = useRamis();
  const [busy, setBusy] = useState<OrderStatus | "pay" | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const go = async (status: OrderStatus) => {
    setBusy(status);
    setNote(null);
    try {
      const sms = await setOrderStatus(o.id, status);
      if (sms) setNote(sms.status === "sent" ? `SMS sent to ${sms.to}` : sms.status === "simulated" ? `SMS simulated to ${sms.to} (add ARKESEL_API_KEY to send)` : `SMS failed: ${sms.detail}`);
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Update failed");
    }
    setBusy(null);
  };

  const paid = o.payment_status === "paid";
  const waiting = o.status === "awaiting_payment";

  return (
    <article className={`rounded-3xl bg-white p-5 ring-1 ${o.status === "new" ? "ring-2 ring-red-300" : "ring-stone-200"} ${waiting || o.status === "cancelled" ? "opacity-70" : ""}`}>
      {waiting && (
        <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          Waiting for the customer&apos;s MoMo / card payment. Don&apos;t start this order yet: it moves to New by itself once Paystack confirms, or is cancelled after 30 minutes.
        </p>
      )}
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-stone-400">#{shortId(o.id)} • {timeAgo(o.created_at)}</p>
          <p className="mt-0.5 text-lg font-semibold">{o.customer_name}</p>
          <a href={`tel:${o.customer_phone}`} className="inline-flex items-center gap-1 text-sm text-emerald-700 hover:underline">
            <Phone className="h-3.5 w-3.5" /> {o.customer_phone}
          </a>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[o.status]}`}>{STATUS_LABEL[o.status]}</span>
      </header>

      <p className="mt-3 flex items-start gap-1.5 text-sm text-stone-700">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
        <span><strong>{o.zone_label}</strong>{o.landmark ? ` — ${o.landmark}` : ""}</span>
      </p>

      {o.notes && <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900"><strong>Note:</strong> {o.notes}</p>}

      <ul className="mt-3 space-y-1 rounded-2xl bg-stone-50 p-3 text-sm">
        {o.items.map((l) => (
          <li key={l.item_id} className="flex justify-between"><span>{l.qty} × {l.name}</span><span className="text-stone-600">{cedis(l.price * l.qty)}</span></li>
        ))}
        {!!o.discount && <li className="flex justify-between text-emerald-700"><span>Coupon {o.coupon_code}</span><span>− {cedis(o.discount)}</span></li>}
        <li className="flex justify-between text-stone-500"><span>Delivery</span><span>{o.delivery_fee ? cedis(o.delivery_fee) : "Free"}</span></li>
        <li className="flex justify-between border-t border-stone-200 pt-1 font-bold"><span>Total</span><span>{cedis(o.total)}</span></li>
      </ul>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
        {o.payment_method === "online" ? (
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${paid ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
            <CreditCard className="h-3.5 w-3.5" /> {paid ? "Paid (MoMo/Card)" : "Online — awaiting payment"}
          </span>
        ) : (
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${paid ? "bg-emerald-100 text-emerald-800" : "bg-stone-200 text-stone-700"}`}>
            <Banknote className="h-3.5 w-3.5" /> {paid ? "Paid on Delivery" : "Pay on Delivery"}
          </span>
        )}
        {o.payment_reference && <span className="font-mono text-[11px] font-normal text-stone-400">Ref {o.payment_reference}</span>}
        {!paid && (
          <button
            onClick={async () => {
              setBusy("pay");
              await setPaymentStatus(o.id, "paid").catch((e: Error) => setNote(e.message));
              setBusy(null);
            }}
            className="rounded-full px-2.5 py-1 text-emerald-700 ring-1 ring-emerald-600/40 hover:bg-emerald-50"
          >
            Mark paid
          </button>
        )}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <StatusBtn active={o.status === "preparing"} busy={busy === "preparing"} onClick={() => go("preparing")} Icon={ChefHat} label="Preparing" />
        <StatusBtn active={o.status === "out_for_delivery"} busy={busy === "out_for_delivery"} onClick={() => go("out_for_delivery")} Icon={Bike} label="Out for Delivery" hint="Sends SMS" />
        <StatusBtn active={o.status === "completed"} busy={busy === "completed"} onClick={() => go("completed")} Icon={CircleCheck} label="Completed" />
      </div>
      {note && <p className="mt-2 text-xs text-stone-500">{note}</p>}
    </article>
  );
}

function StatusBtn({ active, busy, onClick, Icon, label, hint }: { active: boolean; busy: boolean; onClick: () => void; Icon: typeof ChefHat; label: string; hint?: string }) {
  return (
    <button
      onClick={onClick}
      disabled={busy}
      className={`flex flex-col items-center gap-1 rounded-2xl px-2 py-2.5 text-xs font-semibold transition ${
        active ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-700 hover:bg-stone-200"
      } disabled:opacity-60`}
    >
      <Icon className={`h-4 w-4 ${busy ? "animate-pulse" : ""}`} />
      {label}
      {hint && <span className={`text-[10px] font-normal ${active ? "text-stone-300" : "text-stone-500"}`}>{hint}</span>}
    </button>
  );
}
