import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });

export const metadata: Metadata = {
  title: "Rami's — Kitchen • Fresh Fruits • Juices | Tamale, Ghana",
  description:
    "Order authentic Ghanaian dishes, cold-pressed fruit juices and fresh fruits from Rami's in Tamale. Delivery across Tamale or free store pickup. Pay with MoMo, card or on delivery.",
  applicationName: "Rami's",
  appleWebApp: { capable: true, title: "Rami's", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  openGraph: {
    title: "Rami's — Kitchen • Fresh Fruits • Juices",
    description: "Authentic Ghanaian food, cold-pressed juices and fresh fruit, delivered across Tamale.",
    locale: "en_GH",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#01810a" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0a09" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GH" className={`${fraunces.variable} ${jakarta.variable}`} suppressHydrationWarning>
      <head>
        {/* Apply the saved or system theme before the first paint (no white flash). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("ramis:theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`,
          }}
        />
      </head>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
