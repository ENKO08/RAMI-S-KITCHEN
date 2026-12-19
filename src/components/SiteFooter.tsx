import { MapPin, MessageCircle, Phone } from "lucide-react";
import logo from "@/assets/logo.png";
import { SITE, prettyPhone, telLink, whatsappLink } from "@/lib/site";

export default function SiteFooter() {
  return (
    <footer className="bg-stone-900 text-stone-400">
      <div className="kente-bar h-1" />
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 text-sm sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div>
          <span className="inline-block rounded-2xl bg-white px-4 py-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo.src} alt="Rami's" className="h-14 w-auto" width={logo.width} height={logo.height} />
          </span>
          <p className="mt-4 max-w-xs">Authentic Ghanaian food and cold-pressed juice, made fresh every morning in Tamale.</p>
          <nav className="mt-4 flex gap-4 font-medium text-stone-300">
            <a href="/" className="hover:text-white">Menu</a>
            <a href="/about" className="hover:text-white">About us</a>
            <a href="/privacy" className="hover:text-white">Privacy</a>
          </nav>
        </div>
        <div>
          <p className="font-semibold text-white">Call or WhatsApp us</p>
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
          </ul>
        </div>
        <div>
          <p className="font-semibold text-white">Visit &amp; pickup</p>
          <p className="mt-2 flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0" /> {SITE.city}</p>
          <p className="mt-3 text-xs text-stone-500">Delivery within Tamale Metropolis only.</p>
        </div>
        <div>
          <p className="font-semibold text-white">Hours</p>
          {SITE.hours.map((h) => <p key={h} className="mt-1 first:mt-2">{h}</p>)}
        </div>
      </div>
      <p className="border-t border-stone-800 py-5 text-center text-xs text-stone-500">© {new Date().getFullYear()} Rami&apos;s, Tamale. All prices in Ghana Cedis (GH₵).</p>
    </footer>
  );
}
