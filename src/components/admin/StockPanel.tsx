"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, Minus, Plus, Upload } from "lucide-react";
import { useRamis } from "@/lib/store";
import { CATEGORY_LABELS } from "@/lib/seed";
import { cedis } from "@/lib/format";
import type { Category, MenuItem } from "@/lib/types";
import { Modal, ProductImage, StockBadge, inputCls } from "../ui";

export default function StockPanel() {
  const { items, adjustStock, uploadPhoto } = useRamis();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const target = useRef<string | null>(null);

  const run = (p: Promise<unknown>) => p.catch((e: Error) => setError(e.message));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-stone-600">Changes go live on the storefront instantly.</p>
        <button onClick={() => setAdding(true)} className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">
          <Plus className="h-4 w-4" /> Add New Item
        </button>
      </div>
      {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          const id = target.current;
          e.target.value = "";
          if (!file || !id) return;
          setUploading(id);
          setError(null);
          await run(uploadPhoto(id, file));
          setUploading(null);
        }}
      />

      <div className="mt-5 overflow-hidden rounded-3xl bg-white ring-1 ring-stone-200">
        <ul className="divide-y divide-stone-100">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
              <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl">
                <ProductImage src={item.image_url} alt={item.name} category={item.category} className="h-full w-full" />
                {uploading === item.id && (
                  <div className="absolute inset-0 flex items-center justify-center bg-stone-900/50">
                    <Loader2 className="h-6 w-6 animate-spin text-white" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <button onClick={() => setEditing(item)} className="text-left font-semibold hover:underline">{item.name}</button>
                <p className="text-xs text-stone-500">{CATEGORY_LABELS[item.category]} • {item.unit} • {cedis(item.price)}{item.free_delivery ? " • Free delivery" : ""}</p>
                <StockBadge stock={item.stock} className="mt-1.5" />
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    target.current = item.id;
                    fileRef.current?.click();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold ring-1 ring-stone-300 hover:bg-stone-50"
                >
                  <Upload className="h-3.5 w-3.5" /> Upload / Replace Photo
                </button>
                <div className="flex items-center rounded-full bg-stone-100">
                  <button onClick={() => run(adjustStock(item.id, -1))} disabled={item.stock <= 0} className="rounded-full p-2.5 hover:bg-stone-200 disabled:opacity-30" aria-label="Decrease stock">
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-10 text-center font-bold tabular-nums">{item.stock}</span>
                  <button onClick={() => run(adjustStock(item.id, 1))} className="rounded-full p-2.5 hover:bg-stone-200" aria-label="Increase stock">
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <button onClick={() => run(adjustStock(item.id, 10))} className="rounded-full px-2.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">+10</button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {(adding || editing) && (
        <ItemModal
          item={editing}
          onClose={() => {
            setAdding(false);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function ItemModal({ item, onClose }: { item: MenuItem | null; onClose: () => void }) {
  const { upsertItem, uploadPhoto } = useRamis();
  const [form, setForm] = useState({
    name: item?.name ?? "",
    category: (item?.category ?? "dishes") as Category,
    description: item?.description ?? "",
    price: item ? String(item.price) : "",
    unit: item?.unit ?? "",
    stock: item ? String(item.stock) : "10",
    image_url: item?.image_url ?? "",
    is_active: item?.is_active ?? true,
    free_delivery: item?.free_delivery ?? false,
  });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Modal onClose={onClose} label={item ? "Edit item" : "Add new item"}>
      <form
        className="space-y-3 p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          const price = Number(form.price);
          const stock = Math.max(0, Math.floor(Number(form.stock) || 0));
          if (!form.name.trim() || !(price >= 0) || form.price === "") return setError("Name and a valid price are required.");
          setBusy(true);
          setError(null);
          try {
            const slug = form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 40);
            const id = item?.id ?? `${form.category}-${slug}-${Date.now().toString(36)}`;
            await upsertItem({
              id,
              name: form.name.trim(),
              category: form.category,
              description: form.description.trim(),
              price,
              unit: form.unit.trim(),
              stock,
              image_url: form.image_url.trim(),
              is_active: form.is_active,
              free_delivery: form.free_delivery,
            });
            if (file) await uploadPhoto(id, file);
            onClose();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not save item");
          } finally {
            setBusy(false);
          }
        }}
      >
        <h3 className="font-serif text-xl font-semibold">{item ? "Edit item" : "Add New Item"}</h3>
        <input className={inputCls} placeholder="Item name (e.g. Waakye with Wele)" value={form.name} onChange={set("name")} />
        <div className="grid grid-cols-2 gap-3">
          <select className={inputCls} value={form.category} onChange={set("category")}>
            <option value="dishes">Ghanaian Dishes</option>
            <option value="juices">Fresh Fruit Juices</option>
            <option value="fruits">Fresh Fruits</option>
            <option value="packages">Packages &amp; Plans</option>
          </select>
          <input className={inputCls} placeholder="Portion / unit (e.g. 500 ml)" value={form.unit} onChange={set("unit")} />
          <input className={inputCls} placeholder="Price (GH₵)" inputMode="decimal" value={form.price} onChange={set("price")} />
          <input className={inputCls} placeholder="Stock" inputMode="numeric" value={form.stock} onChange={set("stock")} />
        </div>
        <textarea className={`${inputCls} min-h-20`} placeholder="Description" value={form.description} onChange={set("description")} />
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-stone-300 p-3 text-sm text-stone-600 hover:bg-stone-50">
          <ImagePlus className="h-5 w-5 text-stone-400" />
          <span className="flex-1 truncate">{file ? file.name : "Upload product photo (JPG, PNG, WebP)"}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <input className={inputCls} placeholder="…or paste an image URL" value={form.image_url.startsWith("data:") ? "(uploaded photo)" : form.image_url} onChange={set("image_url")} disabled={form.image_url.startsWith("data:")} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="accent-emerald-700" checked={form.free_delivery} onChange={(e) => setForm((f) => ({ ...f, free_delivery: e.target.checked }))} />
          Free delivery on any order with this item (for weekly / monthly plans)
        </label>
        {item && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-emerald-700" checked={form.is_active} onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))} />
            Show on storefront
          </label>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-full bg-stone-900 py-3 font-semibold text-white disabled:opacity-60">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} {item ? "Save changes" : "Add to menu"}
        </button>
      </form>
    </Modal>
  );
}
