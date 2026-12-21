"use client";

import { useEffect, useRef, useState } from "react";
import { Apple, Citrus, Gift, Minus, Plus, UtensilsCrossed, X } from "lucide-react";
import { LOW_STOCK_THRESHOLD } from "@/lib/seed";
import type { Category } from "@/lib/types";

const FALLBACK: Record<Category, { bg: string; Icon: typeof Apple }> = {
  dishes: { bg: "from-amber-200 via-orange-200 to-red-200", Icon: UtensilsCrossed },
  juices: { bg: "from-rose-200 via-amber-100 to-emerald-200", Icon: Citrus },
  fruits: { bg: "from-lime-200 via-amber-100 to-emerald-200", Icon: Apple },
  packages: { bg: "from-amber-200 via-rose-100 to-emerald-200", Icon: Gift },
};

/** Product photo with a branded fallback if the URL is empty or fails to load. */
export function ProductImage({ src, alt, category, className = "" }: { src: string; alt: string; category: Category; className?: string }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  const fb = FALLBACK[category] ?? FALLBACK.fruits;
  useEffect(() => setFailed(false), [src]);
  // Catch images that failed before React hydrated (onError would never fire for them).
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, [src]);
  if (!src || failed) {
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br ${fb.bg} ${className}`} role="img" aria-label={alt}>
        <fb.Icon className="h-12 w-12 text-stone-700/40" strokeWidth={1.3} />
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={`object-cover ${className}`} />;
}

export function StockBadge({ stock, className = "" }: { stock: number; className?: string }) {
  if (stock <= 0)
    return <span className={`inline-flex items-center rounded-full bg-stone-900 px-2.5 py-1 text-xs font-semibold text-white ${className}`}>Sold Out</span>;
  if (stock <= LOW_STOCK_THRESHOLD)
    return (
      <span className={`inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1 text-xs font-semibold text-stone-900 ${className}`}>
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-600" />
        Only {stock} left!
      </span>
    );
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white ${className}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
      In Stock ({stock})
    </span>
  );
}

export function Modal({
  onClose,
  children,
  label,
  wide = false,
}: {
  onClose: () => void;
  children: React.ReactNode;
  label: string;
  wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={label}>
      <div className="animate-fade-in absolute inset-0 bg-stone-950/70 backdrop-blur-sm" onClick={onClose} />
      <div
        className={`animate-pop-in relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl ${wide ? "sm:max-w-4xl" : "sm:max-w-lg"}`}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 rounded-full bg-white/90 p-2 text-stone-700 shadow hover:bg-white"
        >
          <X className="h-5 w-5" />
        </button>
        {children}
      </div>
    </div>
  );
}

export function Stars({ value, size = "h-4 w-4", onChange }: { value: number; size?: string; onChange?: (v: number) => void }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!onChange}
          onClick={() => onChange?.(n)}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          className={onChange ? "cursor-pointer transition hover:scale-110" : "cursor-default"}
        >
          <svg viewBox="0 0 24 24" className={`${size} ${n <= value ? "fill-amber-500 text-amber-500" : "fill-stone-200 text-stone-200"}`}>
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
        </button>
      ))}
    </div>
  );
}

export const inputCls =
  "w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20";

/** − qty + stepper used on product cards and the product view. */
export function QtyStepper({ value, max, onChange, size = "sm" }: { value: number; max: number; onChange: (v: number) => void; size?: "sm" | "lg" }) {
  const pad = size === "lg" ? "p-2.5" : "p-1.5";
  return (
    <div className="flex items-center rounded-full bg-white ring-1 ring-stone-300" role="group" aria-label="Quantity">
      <button type="button" onClick={() => onChange(Math.max(1, value - 1))} disabled={value <= 1} className={`${pad} text-stone-700 hover:text-stone-900 disabled:text-stone-300`} aria-label="Decrease quantity">
        <Minus className="h-4 w-4" />
      </button>
      <span className={`${size === "lg" ? "w-9 text-base" : "w-6 text-sm"} text-center font-semibold tabular-nums`} aria-live="polite">{value}</span>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} className={`${pad} text-stone-700 hover:text-stone-900 disabled:text-stone-300`} aria-label="Increase quantity">
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
