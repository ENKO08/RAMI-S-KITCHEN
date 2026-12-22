import type { Metadata } from "next";
import { Eye, MessageCircle, Phone, Sprout, Target } from "lucide-react";
import SubpageShell from "@/components/SubpageShell";
import { ABOUT } from "@/content/about";
import { SITE, prettyPhone, telLink, whatsappLink } from "@/lib/site";

export const metadata: Metadata = {
  title: "About Rami's — Our story, brands and impact | Tamale",
  description: "Meet Rami's in Tamale: our story, our family of food, grocery and wellness brands, our zero-waste approach and the people behind it.",
};

const SECTIONS = [
  { href: "#story", label: "Our story" },
  { href: "#brands", label: "Brands" },
  { href: "#sustainability", label: "Zero waste" },
  { href: "#training", label: "Training" },
  { href: "#team", label: "Team" },
];

const EYEBROW = "text-sm font-semibold uppercase tracking-widest text-emerald-700";
const HEADING = "mt-2 font-serif text-3xl font-semibold sm:text-4xl";

export default function AboutPage() {
  const { headline, intro, heroPhoto, founder, story, storyPhoto, mission, vision, milestones, brands, products, sustainability, training, team, values } = ABOUT;
  const hasFounder = Boolean(founder.name || founder.bio.length);

  return (
    <SubpageShell>
      <main>
        <section className="bg-stone-900 text-stone-50">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-20">
            <div>
              <p className="text-sm font-semibold uppercase tracking-widest text-amber-400">About us</p>
              <h1 className="mt-3 font-serif text-4xl font-semibold leading-tight sm:text-5xl">{headline}</h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-stone-300">{intro}</p>
              <nav className="mt-7 flex flex-wrap gap-2" aria-label="On this page">
                {SECTIONS.map((s) => (
                  <a key={s.href} href={s.href} className="rounded-full px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/25 hover:bg-white/10">{s.label}</a>
                ))}
              </nav>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroPhoto.src} alt={heroPhoto.alt} width={1200} height={798} className="aspect-[3/2] w-full rounded-3xl object-cover" />
          </div>
        </section>

        {story.length > 0 && (
          <section id="story" className="scroll-mt-16 bg-white">
            <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-[3fr_2fr] lg:px-8">
              <div>
                <p className={EYEBROW}>Our story</p>
                <h2 className={HEADING}>How Rami&apos;s began</h2>
                {story.map((p) => (
                  <p key={p} className="mt-5 text-lg leading-relaxed text-stone-700">{p}</p>
                ))}
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={storyPhoto.src} alt={storyPhoto.alt} width={816} height={615} loading="lazy" className="aspect-[4/3] w-full rounded-3xl object-cover md:aspect-[4/5]" />
            </div>
            {milestones.length > 0 && (
              <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-8 px-4 pb-16 sm:px-6 lg:grid-cols-4 lg:px-8">
                {milestones.map((m) => (
                  <div key={m.label} className="flex flex-col-reverse justify-end border-t border-stone-300 pt-4">
                    <dt className="mt-1 text-stone-600">{m.label}</dt>
                    <dd className="font-serif text-4xl font-semibold text-emerald-700">{m.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
        )}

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
              <p className="text-sm font-semibold uppercase tracking-widest text-emerald-700">{founder.role}</p>
              <h2 className="mt-2 font-serif text-3xl font-semibold sm:text-4xl">{founder.name}</h2>
              {founder.bio.map((p, i) => (
                <p key={i} className="mt-4 text-lg leading-relaxed text-stone-700">{p}</p>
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

        {brands.length > 0 && (
          <section id="brands" className="scroll-mt-16 bg-white">
            <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
              <p className={EYEBROW}>Our brands</p>
              <h2 className={HEADING}>One family, from kitchen to compost</h2>
              <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {brands.map((b) => (
                  <li key={b.name} className="overflow-hidden rounded-3xl bg-stone-50 ring-1 ring-stone-200">
                    {/* Logos are drawn for a white background, so this tile stays white in dark mode. */}
                    <div className="flex h-40 items-center justify-center bg-[#fff] p-5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={b.logo} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
                    </div>
                    <div className="p-5">
                      <h3 className="font-serif text-xl font-semibold">{b.name}</h3>
                      <p className="mt-0.5 text-sm font-semibold text-emerald-700">{b.kind}</p>
                      <p className="mt-2 leading-relaxed text-stone-700">{b.text}</p>
                      {b.status && <p className="mt-3 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">{b.status}</p>}
                    </div>
                  </li>
                ))}
              </ul>

              {products.length > 0 && (
                <>
                  <h3 className="mt-14 font-serif text-2xl font-semibold">Our product ranges</h3>
                  <p className="mt-2 text-stone-600">Ask us which ones are available today.</p>
                  <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    {products.map((p) => (
                      <li key={p.name} className="flex h-32 items-center justify-center rounded-2xl bg-[#fff] p-4 ring-1 ring-stone-200">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.logo} alt={p.name} loading="lazy" className="max-h-full max-w-full object-contain" />
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </section>
        )}

        <section id="sustainability" className="scroll-mt-16 bg-emerald-900 text-emerald-50">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-2 lg:px-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sustainability.photo.src} alt={sustainability.photo.alt} width={985} height={660} loading="lazy" className="aspect-[3/2] w-full rounded-3xl object-cover" />
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-amber-300"><Sprout className="h-4 w-4" /> Zero waste</p>
              <h2 className="mt-2 font-serif text-3xl font-semibold text-white sm:text-4xl">Our waste is worth something</h2>
              {sustainability.text.map((p) => (
                <p key={p} className="mt-4 text-lg leading-relaxed text-emerald-50">{p}</p>
              ))}
            </div>
            <div className="md:col-span-2">
              <h3 className="font-serif text-xl font-semibold text-white">The UN Sustainable Development Goals we work towards</h3>
              <ul className="mt-4 flex flex-wrap gap-2">
                {sustainability.goals.map((g) => (
                  <li key={g.n} className="rounded-full px-4 py-2 text-sm ring-1 ring-white/25"><span className="font-bold text-amber-300">{g.n}</span> {g.name}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section id="training" className="mx-auto grid max-w-6xl scroll-mt-16 items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-2 lg:px-8">
          <div>
            <p className={EYEBROW}>Training &amp; mentoring</p>
            <h2 className={HEADING}>Sharing what we know</h2>
            <p className="mt-4 text-lg leading-relaxed text-stone-700">{training.text}</p>
            <ul className="mt-6 divide-y divide-stone-100 border-y border-stone-200">
              {training.programmes.map((p) => (
                <li key={p.name} className="py-3">
                  <p className="font-semibold text-stone-900">{p.name}{p.by && <span className="font-normal text-stone-600">, {p.by}</span>}</p>
                  <p className="text-stone-600">{p.topic}</p>
                </li>
              ))}
            </ul>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={training.photo.src} alt={training.photo.alt} width={801} height={603} loading="lazy" className="aspect-[4/3] w-full rounded-3xl object-cover" />
        </section>

        <section id="team" className="scroll-mt-16 border-t border-stone-200">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 md:grid-cols-2 lg:px-8">
            <div>
              <p className={EYEBROW}>Our team</p>
              <h2 className={HEADING}>The people behind Rami&apos;s</h2>
              <p className="mt-4 text-lg leading-relaxed text-stone-700">{team.text}</p>
              <ul className="mt-6 space-y-3">
                {team.people.map((p) => (
                  <li key={p.name}>
                    <p className="font-semibold text-stone-900">{p.name}</p>
                    <p className="text-sm text-stone-600">{p.role}</p>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className={EYEBROW}>Our values</p>
              <h2 className={HEADING}>What we stand for</h2>
              <ul className="mt-4 divide-y divide-stone-100">
                {values.map((v) => <li key={v} className="py-3 text-lg text-stone-700">{v}</li>)}
              </ul>
            </div>
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
            <h2 className="font-serif text-3xl font-semibold">Talk to us</h2>
            <p className="mt-2 text-stone-600">Bulk orders, catering, training or a partnership? Call or WhatsApp us.</p>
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
    </SubpageShell>
  );
}
