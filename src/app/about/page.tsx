import type { Metadata } from "next";
import { ArrowRight, Eye, MessageCircle, Phone, Target } from "lucide-react";
import logo from "@/assets/logo.png";
import ThemeToggle from "@/components/ThemeToggle";
import SiteFooter from "@/components/SiteFooter";
import { ABOUT } from "@/content/about";
import { SITE, prettyPhone, telLink, whatsappLink } from "@/lib/site";

export const metadata: Metadata = {
  title: "About Rami's — Our story, mission and vision | Tamale",
  description: "Meet the people behind Rami's in Tamale: how we started, our mission and our vision for fresh Ghanaian food and juice.",
};

export default function AboutPage() {
  const { founder, story, mission, vision } = ABOUT;
  const hasFounder = Boolean(founder.name || founder.bio.length);

  return (
    <div className="min-h-screen">
      <div className="kente-bar h-1.5" />
      <header className="sticky top-0 z-40 border-b border-stone-200 bg-stone-50/90 backdrop-blur">
        <div className="mx-auto flex h-[60px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href="/" aria-label="Rami's home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo.src} alt="Rami's" className="h-12 w-auto rounded-lg dark:bg-white dark:px-2 dark:py-0.5" width={logo.width} height={logo.height} />
          </a>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <a href="/#menu" className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-800">
              Order now <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="bg-stone-900 text-stone-50">
          <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 sm:py-20">
            <p className="text-sm font-semibold uppercase tracking-widest text-amber-400">About us</p>
            <h1 className="mt-3 font-serif text-4xl font-semibold leading-tight sm:text-5xl">
              Fresh food, honest juice, made in Tamale.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-stone-300">
              Rami&apos;s is a kitchen, juice bar and fresh fruit shop serving Tamale with Ghanaian dishes cooked every morning and juices pressed the same day.
            </p>
          </div>
        </section>

        {hasFounder && (
          <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-[2fr_3fr] lg:px-8">
            <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-100 via-amber-100 to-red-100 ring-1 ring-stone-200">
              {founder.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={founder.photo} alt={founder.name} className="aspect-[4/5] w-full object-cover" />
              ) : (
                <div className="flex aspect-[4/5] items-center justify-center font-serif text-7xl font-semibold text-emerald-700/60">
                  {(() => { const w = founder.name.trim().split(/\s+/); return (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase(); })()}
                </div>
              )}
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-widest text-emerald-700">Meet the {founder.role.toLowerCase()}</p>
              <h2 className="mt-2 font-serif text-3xl font-semibold sm:text-4xl">{founder.name}</h2>
              {founder.bio.map((p, i) => (
                <p key={i} className="mt-4 text-lg leading-relaxed text-stone-700">{p}</p>
              ))}
            </div>
          </section>
        )}

        {story.length > 0 && (
          <section className="bg-white">
            <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
              <p className="text-sm font-semibold uppercase tracking-widest text-emerald-700">Our story</p>
              <h2 className="mt-2 font-serif text-3xl font-semibold sm:text-4xl">How Rami&apos;s began</h2>
              {story.map((p, i) => (
                <p key={i} className="mt-5 text-lg leading-relaxed text-stone-700">{p}</p>
              ))}
            </div>
          </section>
        )}

        {(mission || vision) && (
          <section className="mx-auto grid max-w-6xl gap-6 px-4 py-16 sm:px-6 md:grid-cols-2 lg:px-8">
            {mission && (
              <div className="rounded-3xl bg-emerald-700 p-8 text-white">
                <Target className="h-8 w-8 text-amber-300" />
                <h2 className="mt-4 font-serif text-2xl font-semibold">Our mission</h2>
                <p className="mt-3 text-lg leading-relaxed text-emerald-50">{mission}</p>
              </div>
            )}
            {vision && (
              <div className="rounded-3xl bg-amber-500 p-8 text-stone-900">
                <Eye className="h-8 w-8 text-emerald-800" />
                <h2 className="mt-4 font-serif text-2xl font-semibold">Our vision</h2>
                <p className="mt-3 text-lg leading-relaxed">{vision}</p>
              </div>
            )}
          </section>
        )}

        <section className="bg-white">
          <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
            <h2 className="font-serif text-3xl font-semibold">Talk to us</h2>
            <p className="mt-2 text-stone-600">Questions, bulk orders or catering? Call or WhatsApp us.</p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {SITE.phones.map((p) => (
                <div key={p} className="rounded-3xl bg-stone-50 p-6 ring-1 ring-stone-200">
                  <p className="font-serif text-2xl font-semibold">{prettyPhone(p)}</p>
                  <div className="mt-4 flex justify-center gap-2">
                    <a href={telLink(p)} className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-4 py-2 text-sm font-semibold text-white">
                      <Phone className="h-4 w-4" /> Call
                    </a>
                    <a href={whatsappLink(p)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">
                      <MessageCircle className="h-4 w-4" /> WhatsApp
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
