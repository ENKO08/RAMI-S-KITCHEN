"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Tag, Trash2 } from "lucide-react";
import { useRamis } from "@/lib/store";
import { cedis } from "@/lib/format";
import type { Coupon } from "@/lib/types";
import { inputCls } from "../ui";

const describe = (c: Coupon) => (c.kind === "percent" ? `${c.value}% off` : `${cedis(c.value)} off`);

export default function CouponsPanel() {
  const { coupons, refreshCoupons, upsertCoupon, deleteCoupon } = useRamis();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ code: "", kind: "percent" as Coupon["kind"], value: "", min_subtotal: "", expires: "", max_uses: "" });
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    refreshCoupons()
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [refreshCoupons]);

  const run = async (key: string, p: Promise<unknown>) => {
    setBusy(key);
    setError(null);
    try {
      await p;
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      return false;
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
      <form
        className="h-fit space-y-3 rounded-3xl bg-white p-5 ring-1 ring-stone-200"
        onSubmit={async (e) => {
          e.preventDefault();
          const value = Number(form.value);
          if (!form.code.trim() || !(value > 0)) return setError("Add a code and a discount.");
          const ok = await run(
            "new",
            upsertCoupon({
              code: form.code,
              kind: form.kind,
              value,
              min_subtotal: Number(form.min_subtotal) || 0,
              active: true,
              // End of the chosen day, Ghana time (GMT).
              expires_at: form.expires ? new Date(`${form.expires}T23:59:59Z`).toISOString() : null,
              max_uses: form.max_uses ? Math.max(1, Math.floor(Number(form.max_uses))) : null,
              uses: 0,
            }),
          );
          if (ok) setForm({ code: "", kind: "percent", value: "", min_subtotal: "", expires: "", max_uses: "" });
        }}
      >
        <h3 className="flex items-center gap-2 font-serif text-xl font-semibold"><Tag className="h-5 w-5 text-amber-500" /> New coupon</h3>
        <p className="text-sm text-stone-500">Customers type the code in their order. Saving an existing code updates it.</p>
        <input className={`${inputCls} font-mono uppercase`} placeholder="Code (e.g. SOBOLO20)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} maxLength={24} />
        <div className="grid grid-cols-2 gap-3">
          <select className={inputCls} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as Coupon["kind"] })}>
            <option value="percent">Percent off</option>
            <option value="amount">GH₵ off</option>
          </select>
          <input className={inputCls} inputMode="decimal" placeholder={form.kind === "percent" ? "e.g. 10 (%)" : "e.g. 15 (GH₵)"} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
          <input className={inputCls} inputMode="decimal" placeholder="Min. order GH₵ (optional)" value={form.min_subtotal} onChange={(e) => setForm({ ...form, min_subtotal: e.target.value })} />
          <input className={inputCls} inputMode="numeric" placeholder="Max uses (optional)" value={form.max_uses} onChange={(e) => setForm({ ...form, max_uses: e.target.value })} />
        </div>
        <label className="block text-sm text-stone-600">
          Ends on (optional)
          <input type="date" className={`${inputCls} mt-1`} value={form.expires} onChange={(e) => setForm({ ...form, expires: e.target.value })} />
        </label>
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button disabled={busy === "new"} className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-700 py-3 font-semibold text-white hover:bg-emerald-800 disabled:opacity-60">
          {busy === "new" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Save coupon
        </button>
      </form>

      <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-stone-200">
        {loading ? (
          <p className="flex items-center gap-2 p-6 text-sm text-stone-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading coupons…</p>
        ) : coupons.length === 0 ? (
          <p className="p-6 text-sm text-stone-500">No coupons yet.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {coupons.map((c) => {
              const expired = Boolean(c.expires_at && new Date(c.expires_at).getTime() < Date.now());
              const usedUp = c.max_uses != null && c.uses >= c.max_uses;
              return (
                <li key={c.code} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono font-semibold">{c.code}</p>
                    <p className="text-xs text-stone-500">
                      {describe(c)}
                      {c.min_subtotal > 0 ? ` • min. ${cedis(c.min_subtotal)}` : ""}
                      {c.expires_at ? ` • ends ${new Date(c.expires_at).toLocaleDateString("en-GH", { day: "numeric", month: "short", year: "numeric" })}` : ""}
                      {` • used ${c.uses}${c.max_uses != null ? ` of ${c.max_uses}` : ""}`}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${c.active && !expired && !usedUp ? "bg-emerald-100 text-emerald-800" : "bg-stone-200 text-stone-600"}`}>
                    {!c.active ? "Paused" : expired ? "Expired" : usedUp ? "Used up" : "Active"}
                  </span>
                  <button
                    onClick={() => run(c.code, upsertCoupon({ ...c, active: !c.active }))}
                    disabled={busy === c.code}
                    className="rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-stone-300 hover:bg-stone-50 disabled:opacity-50"
                  >
                    {c.active ? "Pause" : "Turn on"}
                  </button>
                  <button
                    onClick={() => run(c.code, deleteCoupon(c.code))}
                    disabled={busy === c.code}
                    className="p-1.5 text-stone-400 hover:text-red-600 disabled:opacity-50"
                    aria-label={`Delete ${c.code}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
