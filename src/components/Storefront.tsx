"use client";

import { useMemo, useState } from "react";
import { ArrowRight, CalendarDays, Check, ChefHat, Clock, Eye, Flame, Gift, Leaf, MapPin, MessageCircle, PartyPopper, Phone, Plus, Repeat, Search, ShieldCheck, ShoppingBag, Truck } from "lucide-react";
import { useRamis } from "@/lib/store";
import { CATEGORY_LABELS, DELIVERY_ZONES, commonsSourcePage } from "@/lib/seed";
import { ABOUT } from "@/content/about";
import { SITE, prettyPhone, telLink, whatsappLink } from "@/lib/site";
import { cedis } from "@/lib/format";
import type { Category, MenuItem } from "@/lib/types";
import { Modal, ProductImage, QtyStepper, StockBadge } from "./ui";

type Filter = "all" | Category;

/* ------------------------------------------------------------------ */
export function Hero() {
  const { items } = useRamis();
  const inStock = items.filter((i) => i.stock > 0);
  const juices = inStock.filter((i) => i.category === "juices").length;
  const dishes = inStock.filter((i) => i.category === "dishes").length;
  const fruits = inStock.filter((i) => i.category === "fruits").length;
  const heroImg = items.find((i) => i.id === "dish-fried-rice-chicken") ?? items[0];

  return (
    <section className="relative overflow-hidden bg-stone-900 text-stone-50">
      <div className="absolute inset-0 opacity-[0.07] kente-pattern" />
      <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.15fr_1fr] md:py-20 lg:px-8">
        <div className="flex flex-col justify-center">
          <div className="mb-5 inline-flex w-fit items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-emerald-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            KITCHEN IS LIVE • FRESH STOCK TODAY
          </div>
          <h1 className="font-serif text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            Home-cooked Ghanaian food &amp; <span className="italic text-amber-400">cold-pressed</span> juice, across Tamale.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-stone-300 sm:text-lg">
            From smoky fried rice to our signature 1702 Sobolo and sweet sugarloaf pineapples. Order in a minute and we&apos;ll bring it to
            your door in Sakasaka, Kalpohin, Choggu, UDS Dungu and beyond.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#menu" className="inline-flex items-center gap-2 rounded-full bg-amber-500 px-6 py-3 font-semibold text-stone-900 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400">
              Order now <ArrowRight className="h-4 w-4" />
            </a>
            <a href="#reviews" className="inline-flex items-center gap-2 rounded-full border border-stone-600 px-6 py-3 font-semibold text-stone-100 transition hover:border-stone-400">
              See reviews
            </a>
          </div>
          <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-stone-700 pt-6">
            {[
              { label: "Dishes ready", value: dishes, Icon: ChefHat },
              { label: "Juices pressed", value: juices, Icon: Flame },
              { label: "Fresh fruits", value: fruits, Icon: Leaf },
            ].map(({ label, value, Icon }) => (
              <div key={label}>
                <dt className="flex items-center gap-1.5 text-xs text-stone-400">
                  <Icon className="h-3.5 w-3.5" /> {label}
                </dt>
                <dd className="mt-1 font-serif text-3xl font-semibold text-white">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative hidden md:block">
          <div className="absolute -right-6 -top-6 h-40 w-40 rounded-full bg-amber-500/20 blur-3xl" />
          <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] ring-1 ring-white/10">
            {heroImg && <ProductImage src={heroImg.image_url} alt={heroImg.name} category={heroImg.category} className="h-full w-full" />}
            <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-white/95 p-4 text-stone-900 shadow-xl backdrop-blur">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Today&apos;s favourite</p>
                  <p className="mt-0.5 font-serif text-lg font-semibold leading-tight">{heroImg?.name}</p>
                </div>
                <p className="whitespace-nowrap font-semibold">{heroImg && cedis(heroImg.price)}</p>
              </div>
              <div className="mt-3 flex items-center gap-4 text-xs text-stone-600">
                <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> 30–45 min</span>
                <span className="flex items-center gap-1"><Truck className="h-3.5 w-3.5" /> From GH₵ 10</span>
                <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> Tamale only</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
export function Menu({ onOpen }: { onOpen: (item: MenuItem) => void }) {
  const { items, addToCart, cart, ready } = useRamis();
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items.filter(
      (i) =>
        i.is_active &&
        (filter === "all" || i.category === filter) &&
        (!inStockOnly || i.stock > 0) &&
        (!needle || `${i.name} ${i.description} ${i.unit}`.toLowerCase().includes(needle)),
    );
  }, [items, filter, q, inStockOnly]);

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: 0, dishes: 0, juices: 0, fruits: 0, packages: 0 };
    items.forEach((i) => {
      if (!i.is_active) return;
      c.all++;
      c[i.category]++;
    });
    return c;
  }, [items]);

  return (
    <section id="menu" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-14 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-emerald-700">Today&apos;s menu</p>
          <h2 className="mt-1 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">Cooked, pressed &amp; picked fresh</h2>
        </div>
        <p className="text-sm text-stone-500">Stock updates live as orders come in.</p>
      </div>

      <div className="sticky top-[60px] z-30 -mx-4 mt-8 border-b border-stone-200 bg-stone-50/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1" role="tablist">
            {(Object.keys(CATEGORY_LABELS) as Filter[]).filter((key) => key === "all" || counts[key] > 0).map((key) => (
              <button
                key={key}
                role="tab"
                aria-selected={filter === key}
                onClick={() => setFilter(key)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${
                  filter === key ? "bg-stone-900 text-white shadow" : "bg-white text-stone-700 ring-1 ring-stone-200 hover:ring-stone-400"
                }`}
              >
                {CATEGORY_LABELS[key]} <span className={filter === key ? "text-amber-400" : "text-stone-400"}>{counts[key]}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <label className="relative flex-1 lg:w-72 lg:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search sobolo, kenkey, mango…"
                className="w-full rounded-full border border-stone-300 bg-white py-2 pl-9 pr-4 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </label>
            <label className="flex cursor-pointer select-none items-center gap-2 whitespace-nowrap text-sm font-medium text-stone-700">
              <span className="relative inline-flex">
                <input type="checkbox" className="peer sr-only" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} />
                <span className="h-6 w-11 rounded-full bg-stone-300 transition peer-checked:bg-emerald-600" />
                <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
              </span>
              In Stock Only
            </label>
          </div>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="mt-16 text-center text-stone-500">
          <p className="font-serif text-xl text-stone-700">Nothing matches that just yet.</p>
          <p className="mt-1 text-sm">Try another search or turn off “In Stock Only”.</p>
        </div>
      ) : (
        <div className={`mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${ready ? "" : "opacity-80"}`}>
          {visible.map((item) => (
            <ProductCard key={item.id} item={item} inCart={cart[item.id] ?? 0} onOpen={() => onOpen(item)} onAdd={(n) => addToCart(item.id, n)} />
          ))}
        </div>
      )}
    </section>
  );
}

function ProductCard({ item, inCart, onOpen, onAdd }: { item: MenuItem; inCart: number; onOpen: () => void; onAdd: (qty: number) => void }) {
  const soldOut = item.stock <= 0;
  const left = Math.max(0, item.stock - inCart);
  const maxed = left <= 0;
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const n = Math.min(qty, Math.max(1, left));
  return (
    <article className={`group flex flex-col overflow-hidden rounded-3xl bg-white ring-1 ring-stone-200 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-stone-900/5 ${soldOut ? "opacity-75" : ""}`}>
      <button onClick={onOpen} className="relative aspect-[4/3] overflow-hidden" aria-label={`View ${item.name}`}>
        <ProductImage src={item.image_url} alt={item.name} category={item.category} className={`h-full w-full transition duration-500 group-hover:scale-105 ${soldOut ? "grayscale" : ""}`} />
        <StockBadge stock={item.stock} className="absolute left-3 top-3 shadow" />
        {item.free_delivery && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold text-stone-900 shadow">
            <Truck className="h-3.5 w-3.5" /> Free delivery
          </span>
        )}
        <span className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-stone-900/70 px-2.5 py-1 text-xs font-medium text-white opacity-0 backdrop-blur transition group-hover:opacity-100">
          <Eye className="h-3.5 w-3.5" /> View
        </span>
      </button>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">{item.unit}</p>
        <h3 className="mt-1 font-serif text-lg font-semibold leading-snug text-stone-900">{item.name}</h3>
        <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-stone-600">{item.description}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="text-lg font-bold text-stone-900">{cedis(item.price)}</span>
          {!soldOut && !maxed && <QtyStepper value={n} max={left} onChange={setQty} />}
        </div>
        <button
          onClick={() => {
            onAdd(n);
            setQty(1);
            setAdded(true);
            window.setTimeout(() => setAdded(false), 1500);
          }}
          disabled={soldOut || maxed}
          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-600"
        >
          {soldOut ? "Sold Out" : maxed ? `All ${item.stock} in your order` : added ? (
            <>
              <Check className="h-4 w-4" /> Added{inCart > 0 ? ` (${inCart} in order)` : ""}
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" /> {item.category === "packages" ? "Choose package" : "Add to order"}{n > 1 ? ` • ${cedis(item.price * n)}` : ""}
            </>
          )}
        </button>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
export function Lightbox({ item, onClose }: { item: MenuItem; onClose: () => void }) {
  const { items, addToCart, cart } = useRamis();
  const live = items.find((i) => i.id === item.id) ?? item;
  const inCart = cart[live.id] ?? 0;
  const left = Math.max(0, live.stock - inCart);
  const disabled = left <= 0;
  const [qty, setQty] = useState(1);
  const n = Math.min(qty, Math.max(1, left));
  return (
    <Modal onClose={onClose} label={`${live.name} photo`} wide>
      <div className="grid md:grid-cols-[1.4fr_1fr]">
        <div className="relative bg-stone-900">
          <ProductImage src={live.image_url.replace("w=1200", "w=2000").replace("width=1200", "width=2000")} alt={live.name} category={live.category} className="aspect-square h-full max-h-[70vh] w-full md:aspect-auto md:min-h-[480px]" />
        </div>
        <div className="flex flex-col p-6 sm:p-8">
          <StockBadge stock={live.stock} className="w-fit" />
          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-emerald-700">{CATEGORY_LABELS[live.category]} • {live.unit}</p>
          <h3 className="mt-1 font-serif text-2xl font-semibold leading-tight">{live.name}</h3>
          <p className="mt-3 flex-1 leading-relaxed text-stone-600">{live.description}</p>
          {commonsSourcePage(live.image_url) && (
            <a
              href={commonsSourcePage(live.image_url)!}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 text-xs text-stone-400 underline-offset-2 hover:underline"
            >
              Photo: Wikimedia Commons (author &amp; license)
            </a>
          )}
          {live.free_delivery && (
            <p className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
              <Truck className="h-3.5 w-3.5" /> Free delivery on any order with this package
            </p>
          )}
          <div className="mt-6 flex items-center justify-between gap-3">
            <p className="font-serif text-3xl font-semibold">{cedis(live.price)}</p>
            {!disabled && <QtyStepper value={n} max={left} onChange={setQty} size="lg" />}
          </div>
          <button
            onClick={() => {
              addToCart(live.id, n);
              setQty(1);
            }}
            disabled={disabled}
            className="mt-4 inline-flex items-center justify-center gap-2 rounded-full bg-emerald-700 px-6 py-3.5 font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-600"
          >
            <ShoppingBag className="h-5 w-5" />
            {live.stock <= 0 ? "Sold Out" : disabled ? "All available stock added" : `Add ${n} to order • ${cedis(live.price * n)}${inCart ? ` (${inCart} in cart)` : ""}`}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
export function InfoStrip() {
  const minFee = Math.min(...DELIVERY_ZONES.filter((z) => z.fee > 0).map((z) => z.fee));
  return (
    <section className="border-y border-stone-200 bg-white">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        {[
          { Icon: Truck, title: `Tamale delivery from GH₵ ${minFee}`, body: "Central, Kalpohin, Choggu, Lamashegu, UDS Dungu & more. Or pick up free." },
          { Icon: ShieldCheck, title: "MoMo, card or pay on delivery", body: "MTN MoMo, Telecel Cash, AT Money and cards, or cash at the door." },
          { Icon: Gift, title: "Free delivery on weekly & monthly plans", body: "Juice and fruit plans come to your door at no extra cost." },
          { Icon: Leaf, title: "Pressed & cooked every morning", body: "No concentrates, no reheated food. When it's gone, it's gone." },
        ].map(({ Icon, title, body }) => (
          <div key={title} className="flex gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <p className="font-semibold text-stone-900">{title}</p>
              <p className="mt-0.5 text-sm text-stone-600">{body}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/** Weekly / monthly plans and mixed packs ("Subscribe for perks"). */
export function Packages({ onOpen }: { onOpen: (item: MenuItem) => void }) {
  const { items, cart, addToCart } = useRamis();
  const packs = items.filter((i) => i.is_active && i.category === "packages");
  if (!packs.length) return null;
  return (
    <section id="packages" className="scroll-mt-20 bg-emerald-900 text-emerald-50">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[1fr_2fr] lg:items-start">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-amber-300">Packages &amp; plans</p>
            <h2 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-white sm:text-4xl">Subscribe for juicy perks</h2>
            <p className="mt-3 leading-relaxed text-emerald-100/80">
              Pay once for the week or the month and we bring fresh juice or a cut fruit bowl to your home, office or hostel every weekday.
            </p>
            <ul className="mt-5 space-y-2 text-sm">
              {[
                { Icon: Truck, t: "Free delivery anywhere we deliver in Tamale" },
                { Icon: Repeat, t: "Pick your flavours and delivery days in the order note" },
                { Icon: CalendarDays, t: "We call to confirm your schedule before the first drop" },
              ].map(({ Icon, t }) => (
                <li key={t} className="flex items-start gap-2.5"><Icon className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" /> {t}</li>
              ))}
            </ul>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {packs.map((p) => {
              const inCart = cart[p.id] ?? 0;
              const full = p.stock - inCart <= 0;
              return (
                <article key={p.id} className="flex flex-col rounded-3xl bg-white/5 p-5 ring-1 ring-white/10">
                  <button onClick={() => onOpen(p)} className="text-left">
                    <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">{p.unit}</p>
                    <h3 className="mt-1 font-serif text-xl font-semibold text-white hover:underline">{p.name}</h3>
                  </button>
                  <p className="mt-2 line-clamp-3 flex-1 text-sm text-emerald-100/80">{p.description}</p>
                  <div className="mt-4 flex items-end justify-between gap-3">
                    <div>
                      <p className="font-serif text-2xl font-semibold text-white">{cedis(p.price)}</p>
                      {p.free_delivery && <p className="text-xs font-semibold text-amber-300">Free delivery</p>}
                    </div>
                    <button
                      onClick={() => addToCart(p.id)}
                      disabled={full}
                      className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-4 py-2.5 text-sm font-bold text-stone-900 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-white/20 disabled:text-white/60"
                    >
                      {p.stock <= 0 ? "Sold out" : full ? "In your order" : inCart ? <><Check className="h-4 w-4" /> Added ({inCart})</> : "Choose package"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/** Catering / events enquiry ("Contact us for events"). */
export function EventsCta() {
  const phone = SITE.phones[0];
  const text = encodeURIComponent("Hello Rami's, I'd like a quote for an event. Date: … Number of guests: … Location in Tamale: …");
  return (
    <section id="events" className="scroll-mt-20 mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="grid items-center gap-6 rounded-[2rem] bg-amber-100 p-8 ring-1 ring-amber-200 sm:p-10 md:grid-cols-[1.5fr_1fr]">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-amber-800"><PartyPopper className="h-4 w-4" /> Events &amp; catering</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-stone-900">Weddings, naming ceremonies, office lunches</h2>
          <p className="mt-3 max-w-xl text-stone-700">
            Party trays of fried rice and chicken, sobolo and fresh juice by the crate, and cut fruit platters for your guests. Tell us the date and how many people, and we&apos;ll send a quote.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row md:flex-col">
          <a href={`${whatsappLink(phone)}?text=${text}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-full bg-emerald-700 px-6 py-3 font-semibold text-white hover:bg-emerald-800">
            <MessageCircle className="h-4 w-4" /> WhatsApp for a quote
          </a>
          <a href={telLink(phone)} className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 font-semibold text-stone-900 ring-1 ring-stone-400 hover:bg-white/60">
            <Phone className="h-4 w-4" /> Call {prettyPhone(phone)}
          </a>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/** Short introduction to the wider business, linking to the About page. */
export function BrandsTeaser() {
  return (
    <section id="brands" className="mx-auto max-w-7xl scroll-mt-20 px-4 pb-14 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-widest text-emerald-700">The Rami&apos;s family</p>
          <h2 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">More than a kitchen</h2>
          <p className="mt-3 leading-relaxed text-stone-600">Groceries, high-fibre bakes, seafood, nutrition advice and compost made from our own fruit waste.</p>
        </div>
        <a href="/about#brands" className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-stone-800">
          Meet our brands <ArrowRight className="h-4 w-4" />
        </a>
      </div>
      <ul className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {ABOUT.brands.filter((b) => b.name !== "Fingaz").map((b) => (
          <li key={b.name} className="flex h-32 items-center justify-center rounded-2xl bg-[#fff] p-4 ring-1 ring-stone-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={b.logo} alt={b.name} loading="lazy" className="max-h-full max-w-full object-contain" />
          </li>
        ))}
      </ul>
    </section>
  );
}
