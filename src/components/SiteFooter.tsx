import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import logo from "@/assets/logo.png";
import { SITE, SOCIAL_LABELS, prettyPhone, telLink, whatsappLink } from "@/lib/site";

const LINKS = {
  shop: [
    { href: "/#menu", label: "Menu" },
    { href: "/#packages", label: "Weekly & monthly plans" },
    { href: "/#events", label: "Events & catering" },
    { href: "/orders", label: "Track my order" },
  ],
  help: [
    { href: "/help", label: "Help & FAQ" },
    { href: "/delivery", label: "Delivery & returns" },
    { href: "/refunds", label: "Refund policy" },
    { href: "/terms", label: "Terms & conditions" },
    { href: "/privacy", label: "Privacy" },
    { href: "/about", label: "About us" },
    { href: "/about#brands", label: "Our brands" },
  ],
};

const PAYMENTS = ["MTN MoMo", "Telecel Cash", "AT Money", "Visa", "Mastercard", "Cash on delivery"];

export default function SiteFooter() {
  const socials = (Object.keys(SITE.socials) as (keyof typeof SITE.socials)[]).filter((k) => SITE.socials[k]);
  return (
    <footer id="contact" className="scroll-mt-20 bg-stone-900 text-stone-400">
      <div className="kente-bar h-1" />
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 text-sm sm:grid-cols-2 sm:px-6 lg:grid-cols-5 lg:px-8">
        <div className="lg:col-span-2">
          <span className="inline-block rounded-2xl bg-white px-4 py-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo.src} alt="Rami's" className="h-14 w-auto" width={logo.width} height={logo.height} />
          </span>
          <p className="mt-4 max-w-xs">Authentic Ghanaian food and cold-pressed juice, made fresh every morning in Tamale.</p>
          <p className="mt-5 font-semibold text-white">Call or WhatsApp us</p>
          <ul className="mt-2 space-y-2">
            {SITE.phones.map((p) => (
              <li key={p} className="flex items-center gap-3">
                <a href={telLink(p)} className="flex items-center gap-2 text-stone-200 hover:text-white">
                  <Phone className="h-4 w-4 shrink-0" /> {prettyPhone(p)}
                </a>
                <a href={whatsappLink(p)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${prettyPhone(p)}`} className="text-emerald-400 hover:text-emerald-300">
                  <MessageCircle className="h-4 w-4" />
                </a>
              </li>
            ))}
            {SITE.email && (
              <li>
                <a href={`mailto:${SITE.email}`} className="flex items-center gap-2 text-stone-200 hover:text-white">
                  <Mail className="h-4 w-4 shrink-0" /> {SITE.email}
                </a>
              </li>
            )}
          </ul>
          <p className="mt-4 flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0" /> {SITE.city}</p>
          <p className="mt-1 text-xs text-stone-500">Delivery within Tamale Metropolis only.</p>
        </div>
        <div>
          <p className="font-semibold text-white">Shop</p>
          <ul className="mt-2 space-y-1.5">
            {LINKS.shop.map((l) => <li key={l.href}><a href={l.href} className="hover:text-white">{l.label}</a></li>)}
          </ul>
          <p className="mt-6 font-semibold text-white">Hours</p>
          {SITE.hours.map((h) => <p key={h} className="mt-1 first:mt-2">{h}</p>)}
        </div>
        <div>
          <p className="font-semibold text-white">Help &amp; policies</p>
          <ul className="mt-2 space-y-1.5">
            {LINKS.help.map((l) => <li key={l.href}><a href={l.href} className="hover:text-white">{l.label}</a></li>)}
          </ul>
        </div>
        <div>
          <p className="font-semibold text-white">We accept</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {PAYMENTS.map((p) => (
              <li key={p} className="rounded-md bg-stone-800 px-2 py-1 text-xs font-medium text-stone-200 ring-1 ring-stone-700">{p}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-stone-500">Online payments are processed securely by Paystack.</p>
          {socials.length > 0 && (
            <>
              <p className="mt-6 font-semibold text-white">Follow us</p>
              <ul className="mt-2 space-y-1.5">
                {socials.map((k) => (
                  <li key={k}><a href={SITE.socials[k]} target="_blank" rel="noopener noreferrer" className="hover:text-white">{SOCIAL_LABELS[k]}</a></li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
      <p className="border-t border-stone-800 py-5 text-center text-xs text-stone-500">© {new Date().getFullYear()} Rami&apos;s, Tamale. All prices in Ghana Cedis (GH₵).</p>
    </footer>
  );
}
