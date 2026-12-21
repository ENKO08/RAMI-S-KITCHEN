import { ArrowRight } from "lucide-react";
import logo from "@/assets/logo.png";
import SiteFooter from "./SiteFooter";
import ThemeToggle from "./ThemeToggle";

/** Header + footer shared by the help, policy and order-tracking pages. */
export default function SubpageShell({ children }: { children: React.ReactNode }) {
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
      {children}
      <SiteFooter />
    </div>
  );
}

/** Simple text page for policies: title, date line and sections. */
export function PolicyPage({ title, intro, updated, sections }: { title: string; intro: string; updated: string; sections: { h: string; body: (string | string[])[] }[] }) {
  return (
    <SubpageShell>
      <main className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
        <h1 className="font-serif text-4xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-stone-500">Last updated {updated}</p>
        <p className="mt-6 text-lg leading-relaxed text-stone-700">{intro}</p>
        <div className="mt-8 space-y-8 leading-relaxed text-stone-700">
          {sections.map((s) => (
            <section key={s.h}>
              <h2 className="font-serif text-2xl font-semibold text-stone-900">{s.h}</h2>
              {s.body.map((b, i) =>
                Array.isArray(b) ? (
                  <ul key={i} className="mt-3 list-disc space-y-1.5 pl-5">{b.map((li) => <li key={li}>{li}</li>)}</ul>
                ) : (
                  <p key={i} className="mt-3">{b}</p>
                ),
              )}
            </section>
          ))}
        </div>
      </main>
    </SubpageShell>
  );
}
