"use client";

import { useState } from "react";
import { Database, KeyRound, Loader2, Lock, MessageSquare, Package, ShieldCheck, Tag, Truck } from "lucide-react";
import { useRamis } from "@/lib/store";
import { inputCls } from "../ui";
import StockPanel from "./StockPanel";
import OrdersPanel from "./OrdersPanel";
import SmsPanel from "./SmsPanel";
import SetupPanel from "./SetupPanel";
import CouponsPanel from "./CouponsPanel";
import logo from "@/assets/logo.png";

type Tab = "stock" | "orders" | "coupons" | "sms" | "setup";

export default function AdminArea() {
  const { isAdmin } = useRamis();
  return isAdmin ? <AdminConsole /> : <AdminGate />;
}

function AdminGate() {
  const { unlockAdmin, mode } = useRamis();
  const live = mode === "supabase";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <main className="flex min-h-[70vh] items-center justify-center px-4 py-16">
      <form
        className="animate-pop-in w-full max-w-sm rounded-3xl bg-white p-8 text-center shadow-xl ring-1 ring-stone-200"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          const err = await unlockAdmin(email, password);
          setBusy(false);
          if (err) {
            setError(err);
            setPassword("");
          }
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo.src} alt="Rami's" className="mx-auto h-16 w-auto" width={logo.width} height={logo.height} />
        <h1 className="mt-5 flex items-center justify-center gap-2 font-serif text-2xl font-semibold">
          <KeyRound className="h-5 w-5 text-amber-500" /> Owner sign in
        </h1>
        <p className="mt-1 text-sm text-stone-500">Sign in with the owner account to manage stock, orders and SMS alerts.</p>
        {live && (
          <input
            className={`${inputCls} mt-6`}
            type="email"
            autoComplete="username"
            placeholder="Owner email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoFocus
            required
          />
        )}
        <input
          className={`${inputCls} ${live ? "mt-3" : "mt-6"}`}
          type="password"
          autoComplete="current-password"
          placeholder={live ? "Password" : "Demo PIN"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus={!live}
          required
        />
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <button
          disabled={busy || !password || (live && !email)}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-stone-900 py-3 font-semibold text-white disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} Sign in
        </button>
        {live ? (
          <p className="mt-4 text-xs text-stone-400">Only accounts added as Rami&apos;s owners can open this console.</p>
        ) : (
          <p className="mt-4 text-xs text-stone-400">Offline preview: demo PIN 1702. Once Supabase is connected, owners sign in with email and password.</p>
        )}
      </form>
    </main>
  );
}

function AdminConsole() {
  const { lockAdmin, orders, mode, items, adminEmail } = useRamis();
  const [tab, setTab] = useState<Tab>("orders");
  const open = orders.filter((o) => o.status !== "completed" && o.status !== "cancelled" && o.status !== "awaiting_payment").length;
  const low = items.filter((i) => i.stock <= 5).length;

  const tabs: { id: Tab; label: string; Icon: typeof Package; badge?: number }[] = [
    { id: "orders", label: "Orders Inbox", Icon: Truck, badge: open },
    { id: "stock", label: "Stock & Photos", Icon: Package, badge: low },
    { id: "coupons", label: "Coupons", Icon: Tag },
    { id: "sms", label: "SMS Alerts", Icon: MessageSquare },
    { id: "setup", label: "Supabase & Vercel", Icon: Database },
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-emerald-700">Owner console</p>
          <h1 className="font-serif text-3xl font-semibold">Rami&apos;s Admin</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-stone-500">
            <span className={`h-2 w-2 rounded-full ${mode === "supabase" ? "bg-emerald-500" : "bg-amber-500"}`} />
            {mode === "supabase" ? "Connected to Supabase PostgreSQL (live)" : "Offline preview — data saved in this browser (localStorage)"}
          </p>
          {adminEmail && <p className="mt-0.5 text-xs text-stone-400">Signed in as {adminEmail}</p>}
        </div>
        <button onClick={lockAdmin} className="inline-flex w-fit items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700">
          <Lock className="h-4 w-4" /> Sign out
        </button>
      </div>

      <nav className="no-scrollbar mt-6 flex gap-2 overflow-x-auto border-b border-stone-200 pb-px">
        {tabs.map(({ id, label, Icon, badge }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition ${
              tab === id ? "border-emerald-700 text-stone-900" : "border-transparent text-stone-500 hover:text-stone-800"
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
            {!!badge && <span className="rounded-full bg-amber-500 px-1.5 text-xs text-stone-900">{badge}</span>}
          </button>
        ))}
      </nav>

      <div className="mt-6">
        {tab === "orders" && <OrdersPanel />}
        {tab === "stock" && <StockPanel />}
        {tab === "coupons" && <CouponsPanel />}
        {tab === "sms" && <SmsPanel />}
        {tab === "setup" && <SetupPanel />}
      </div>
    </main>
  );
}
