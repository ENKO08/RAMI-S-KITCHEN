"use client";

import { useMemo, useState } from "react";
import { BadgeCheck, Lock, MapPin, Phone, ShoppingBag } from "lucide-react";
import { useRamis } from "@/lib/store";
import { timeAgo } from "@/lib/format";
import type { MenuItem, Order } from "@/lib/types";
import { Hero, InfoStrip, Lightbox, Menu } from "./Storefront";
import { CartDrawer, FeedbackModal } from "./Checkout";
import { Stars, inputCls } from "./ui";
import AdminArea from "./admin/AdminArea";
import logo from "@/assets/logo.png";
import InstallApp from "./InstallApp";
import ThemeToggle from "./ThemeToggle";

export default function RamisApp() {
  const { cart } = useRamis();
  const [view, setView] = useState<"store" | "admin">("store");
  const [cartOpen, setCartOpen] = useState(false);
  const [lightbox, setLightbox] = useState<MenuItem | null>(null);
  const [placed, setPlaced] = useState<Order | null>(null);
  const count = Object.values(cart).reduce((a, b) => a + b, 0);

  return (
    <div className="min-h-screen">
      <div className="kente-bar h-1.5" />
      <header className="sticky top-0 z-40 border-b border-stone-200 bg-stone-50/90 backdrop-blur">
        <div className="mx-auto flex h-[60px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <button onClick={() => setView("store")} className="flex items-center gap-3 text-left" aria-label="Rami's home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo.src} alt="Rami's — Juice, Salads, Food, Groceries" className="h-12 w-auto rounded-lg dark:bg-white dark:px-2 dark:py-0.5" width={logo.width} height={logo.height} />
            <span className="hidden border-l border-stone-300 pl-3 text-xs font-medium leading-tight text-stone-500 md:block">
              Kitchen • Fresh Fruits • Juices
              <br />
              Tamale, Ghana
            </span>
          </button>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              onClick={() => setView(view === "admin" ? "store" : "admin")}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-stone-600 hover:bg-stone-200/60"
            >
              <Lock className="h-4 w-4" />
              <span className="hidden sm:inline">{view === "admin" ? "Back to Store" : "Owner Admin"}</span>
            </button>
            {view === "store" && (
              <button
                onClick={() => setCartOpen(true)}
                className="relative inline-flex items-center gap-2 rounded-full bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-800"
              >
                <ShoppingBag className="h-4 w-4" />
                Order
                {count > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-xs font-bold text-stone-900">
                    {count}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </header>

      {view === "admin" ? (
        <AdminArea />
      ) : (
        <main>
          <Hero />
          <InfoStrip />
          <Menu onOpen={setLightbox} />
          <Reviews />
        </main>
      )}

      <Footer />

      {cartOpen && (
        <CartDrawer
          onClose={() => setCartOpen(false)}
          onPlaced={(o) => {
            setCartOpen(false);
            setPlaced(o);
          }}
        />
      )}
      {lightbox && <Lightbox item={lightbox} onClose={() => setLightbox(null)} />}
      {placed && <FeedbackModal order={placed} onClose={() => setPlaced(null)} />}
      {view === "store" && !cartOpen && <InstallApp />}

      {view === "store" && count > 0 && !cartOpen && (
        <button
          onClick={() => setCartOpen(true)}
          className="animate-pop-in fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full bg-emerald-700 px-6 py-3.5 font-semibold text-white shadow-2xl shadow-emerald-900/30 sm:hidden"
        >
          <ShoppingBag className="h-5 w-5" /> View order ({count})
        </button>
      )}
    </div>
  );
}

function Reviews() {
  const { reviews, addReview } = useRamis();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [area, setArea] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const avg = useMemo(() => (reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0), [reviews]);

  return (
    <section id="reviews" className="scroll-mt-20 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-emerald-700">Tamale says</p>
            <h2 className="mt-1 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">Customer reviews</h2>
            {reviews.length > 0 && (
              <div className="mt-3 flex items-center gap-3">
                <Stars value={Math.round(avg)} size="h-5 w-5" />
                <span className="text-sm text-stone-600">
                  <strong className="text-stone-900">{avg.toFixed(1)}</strong> from {reviews.length} review{reviews.length === 1 ? "" : "s"}
                </span>
              </div>
            )}
          </div>
          <button onClick={() => setOpen((o) => !o)} className="w-fit rounded-full px-5 py-2.5 text-sm font-semibold ring-1 ring-stone-300 hover:bg-stone-50">
            {open ? "Close" : "Write a review"}
          </button>
        </div>

        {open && (
          <form
            className="animate-pop-in mt-6 grid gap-3 rounded-3xl bg-stone-50 p-5 ring-1 ring-stone-200 sm:grid-cols-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!name.trim() || !comment.trim()) return setMsg("Please add your name and a short comment.");
              try {
                await addReview({ customer_name: name.trim(), area: area.trim() || "Tamale", rating, comment: comment.trim(), order_id: null });
                setName(""); setArea(""); setComment(""); setRating(5); setOpen(false); setMsg(null);
              } catch (err) {
                setMsg(err instanceof Error ? err.message : "Could not post review");
              }
            }}
          >
            <input className={inputCls} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
            <input className={inputCls} placeholder="Area in Tamale (e.g. Choggu)" value={area} onChange={(e) => setArea(e.target.value)} maxLength={60} />
            <textarea className={`${inputCls} min-h-24 sm:col-span-2`} placeholder="What did you order? How was it?" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={600} />
            <div className="flex items-center justify-between sm:col-span-2">
              <Stars value={rating} onChange={setRating} size="h-7 w-7" />
              <button className="rounded-full bg-stone-900 px-6 py-2.5 text-sm font-semibold text-white">Post review</button>
            </div>
            {msg && <p className="text-sm text-red-600 sm:col-span-2">{msg}</p>}
            <p className="text-xs text-stone-500 sm:col-span-2">Reviews posted after an order are marked “Verified order”.</p>
          </form>
        )}

        {reviews.length === 0 ? (
          <p className="mt-10 text-stone-500">No reviews yet. Be the first to tell Tamale about Rami&apos;s!</p>
        ) : (
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {reviews.slice(0, 9).map((r) => (
              <figure key={r.id} className="flex flex-col rounded-3xl bg-stone-50 p-6 ring-1 ring-stone-200">
                <Stars value={r.rating} />
                <blockquote className="mt-3 flex-1 leading-relaxed text-stone-700">“{r.comment || "Great food and service."}”</blockquote>
                <figcaption className="mt-5 flex items-center justify-between text-sm">
                  <span>
                    <span className="font-semibold text-stone-900">{r.customer_name}</span>
                    <span className="text-stone-500"> • {r.area}</span>
                  </span>
                  <span className="text-xs text-stone-400">{timeAgo(r.created_at)}</span>
                </figcaption>
                {r.verified && (
                  <span className="mt-2 inline-flex w-fit items-center gap-1 text-xs font-semibold text-emerald-700">
                    <BadgeCheck className="h-3.5 w-3.5" /> Verified order
                  </span>
                )}
              </figure>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="bg-stone-900 text-stone-400">
      <div className="kente-bar h-1" />
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 text-sm sm:grid-cols-3 sm:px-6 lg:px-8">
        <div>
          <span className="inline-block rounded-2xl bg-white px-4 py-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo.src} alt="Rami's" className="h-14 w-auto" width={logo.width} height={logo.height} />
          </span>
          <p className="mt-3">Kitchen • Fresh Fruits • Juices</p>
          <p className="mt-4 max-w-xs">Authentic Ghanaian food and cold-pressed juice, made fresh every morning in Tamale.</p>
        </div>
        <div>
          <p className="font-semibold text-white">Visit &amp; pickup</p>
          <p className="mt-2 flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0" /> Tamale, Northern Region, Ghana</p>
          <p className="mt-2 flex items-start gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0" /> Order online — we&apos;ll call to confirm</p>
        </div>
        <div>
          <p className="font-semibold text-white">Hours</p>
          <p className="mt-2">Mon – Sat: 8:00 am – 9:00 pm</p>
          <p>Sunday: 12:00 pm – 8:00 pm</p>
          <p className="mt-4 text-xs text-stone-500">Delivery within Tamale Metropolis only.</p>
        </div>
      </div>
      <p className="border-t border-stone-800 py-5 text-center text-xs text-stone-500">© {new Date().getFullYear()} Rami&apos;s, Tamale. All prices in Ghana Cedis (GH₵).</p>
    </footer>
  );
}
