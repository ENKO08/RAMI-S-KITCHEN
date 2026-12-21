import type { Metadata } from "next";
import { MessageCircle, Phone } from "lucide-react";
import SubpageShell from "@/components/SubpageShell";
import { FAQ } from "@/content/policies";
import { SITE, prettyPhone, telLink, whatsappLink } from "@/lib/site";

export const metadata: Metadata = {
  title: "Help & FAQ | Rami's, Tamale",
  description: "How to order, track your order, use coupons, weekly and monthly plans, payments and refunds at Rami's.",
  alternates: { canonical: "/help" },
};

export default function HelpPage() {
  return (
    <SubpageShell>
      <main className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
        <h1 className="font-serif text-4xl font-semibold tracking-tight">Help &amp; FAQ</h1>
        <p className="mt-3 text-lg text-stone-600">Quick answers about ordering from Rami&apos;s.</p>
        <div className="mt-8 divide-y divide-stone-200 rounded-3xl bg-white ring-1 ring-stone-200">
          {FAQ.map((f) => (
            <details key={f.q} className="group p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-stone-900">
                {f.q}
                <span className="text-xl leading-none text-stone-400 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 leading-relaxed text-stone-600">{f.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-10 rounded-3xl bg-stone-100 p-6 ring-1 ring-stone-200">
          <p className="font-serif text-xl font-semibold">Still need help?</p>
          <p className="mt-1 text-stone-600">Call or WhatsApp us during opening hours.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {SITE.phones.map((p) => (
              <span key={p} className="flex gap-2">
                <a href={telLink(p)} className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-4 py-2 text-sm font-semibold text-white"><Phone className="h-4 w-4" /> {prettyPhone(p)}</a>
                <a href={whatsappLink(p)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-white"><MessageCircle className="h-4 w-4" /> WhatsApp</a>
              </span>
            ))}
          </div>
        </div>
      </main>
    </SubpageShell>
  );
}
