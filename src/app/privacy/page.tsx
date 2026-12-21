import type { Metadata } from "next";
import logo from "@/assets/logo.png";
import SiteFooter from "@/components/SiteFooter";
import ThemeToggle from "@/components/ThemeToggle";
import { SITE, prettyPhone, telLink, whatsappLink } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy | Rami's, Tamale",
  description: "How Rami's collects, uses and protects your information when you order on our website or mobile app.",
  alternates: { canonical: "/privacy" },
};

const EFFECTIVE_DATE = "19 December 2026";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen">
      <div className="kente-bar h-1.5" />
      <header className="sticky top-0 z-40 border-b border-stone-200 bg-stone-50/90 backdrop-blur">
        <div className="mx-auto flex h-[60px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href="/" aria-label="Rami's home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo.src} alt="Rami's" className="h-12 w-auto rounded-lg dark:bg-white dark:px-2 dark:py-0.5" width={logo.width} height={logo.height} />
          </a>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
        <h1 className="font-serif text-4xl font-semibold tracking-tight">Privacy Policy</h1>
        <p className="mt-2 text-sm text-stone-500">Effective {EFFECTIVE_DATE} · Applies to ramis-kitchen.vercel.app and the Rami&apos;s app for Android and iPhone</p>

        <div className="mt-8 space-y-8 leading-relaxed text-stone-700 [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-stone-900 [&_li]:mt-1.5 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
          <section>
            <p>
              Rami&apos;s (&ldquo;we&rdquo;, &ldquo;us&rdquo;) is a kitchen, fresh fruit and juice business in Tamale, Northern Region, Ghana. This policy
              explains what information we collect when you order from us on our website or mobile app, why we collect it, and the choices you have.
              We follow Ghana&apos;s Data Protection Act, 2012 (Act 843).
            </p>
          </section>

          <section>
            <h2>What we collect</h2>
            <ul>
              <li><strong>Order details:</strong> your name, phone number, delivery zone, the landmark or house number you type, any order note you add, the items you order, any coupon code you use and the order total.</li>
              <li><strong>Payment details:</strong> if you pay online, Paystack processes your MoMo or card payment. We receive only the payment reference, amount, payment method type and whether it succeeded. We never see or store your card number or MoMo PIN.</li>
              <li><strong>Reviews:</strong> the name, area, star rating and comment you choose to post. Reviews are public.</li>
              <li><strong>On your device:</strong> the app and website keep your cart and, in the mobile app, the details you last used at checkout, so you don&apos;t have to type them again. The website also remembers the orders you placed on that browser so you can track them. This stays on your phone or browser.</li>
              <li><strong>Technical data:</strong> our hosting providers keep standard server logs (such as IP address and time of request) for security and to keep the service running.</li>
            </ul>
            <p className="mt-3">We do not use advertising trackers, we do not collect your GPS location, and you do not need an account to order.</p>
          </section>

          <section>
            <h2>How we use it</h2>
            <ul>
              <li>To prepare and deliver your order, and to call or text you about it (for example, when it is out for delivery).</li>
              <li>To confirm online payments and handle refunds or payment problems.</li>
              <li>To show customer reviews on our website and app.</li>
              <li>To keep our records, prevent fraud and meet our legal and tax obligations.</li>
            </ul>
            <p className="mt-3">We do not sell your information and we do not use it for marketing unless you ask us to.</p>
          </section>

          <section>
            <h2>Who we share it with</h2>
            <p>Only the service providers we need to run Rami&apos;s, and only for the purposes above:</p>
            <ul>
              <li><strong>Supabase</strong>, which hosts our database of menu items, orders and reviews.</li>
              <li><strong>Vercel</strong>, which hosts our website and order system.</li>
              <li><strong>Paystack</strong>, which processes online MoMo and card payments under its own privacy policy.</li>
              <li><strong>Arkesel</strong>, which delivers our order text messages (SMS).</li>
              <li>Our delivery riders, who receive your name, phone number and delivery landmark for your order.</li>
            </ul>
            <p className="mt-3">Some of these providers store data on servers outside Ghana. We may also share information if the law requires it.</p>
          </section>

          <section>
            <h2>How long we keep it</h2>
            <p>
              We keep order records for up to 6 years for accounting and tax purposes, then delete them. Reviews stay public until you ask us to remove
              them. Information saved on your device stays there until you clear the app&apos;s data or your browser storage, or uninstall the app.
            </p>
          </section>

          <section>
            <h2>Your choices and rights</h2>
            <p>
              You can ask us to show you the information we hold about you, correct it, or delete it (including your reviews), unless we must keep an
              order record by law. Contact us using the details below and tell us the phone number you ordered with. We will reply within 30 days.
            </p>
          </section>

          <section>
            <h2>Security</h2>
            <p>
              Orders and customer details can only be read by Rami&apos;s staff through a signed-in owner account. Connections to our website and app
              are encrypted (HTTPS), and payments are handled by Paystack.
            </p>
          </section>

          <section>
            <h2>Children</h2>
            <p>Our service is meant for people aged 13 and over. We do not knowingly collect information from younger children.</p>
          </section>

          <section>
            <h2>Changes</h2>
            <p>If we change this policy, we will update it on this page and change the effective date above.</p>
          </section>

          <section>
            <h2>Contact us</h2>
            <p>Rami&apos;s, {SITE.city}</p>
            <ul>
              {SITE.phones.map((p) => (
                <li key={p}>
                  Call <a className="font-semibold text-emerald-700 hover:underline" href={telLink(p)}>{prettyPhone(p)}</a>
                  {" "}or{" "}
                  <a className="font-semibold text-emerald-700 hover:underline" href={whatsappLink(p)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <p className="mt-12 border-t border-stone-200 pt-6 text-sm">
          <a href="/" className="font-semibold text-emerald-700 hover:underline">← Back to Rami&apos;s menu</a>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
