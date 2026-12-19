# Rami's — Kitchen • Fresh Fruits • Juices (Tamale, Ghana)

Production-ready Next.js (App Router) storefront + owner console for Rami's: Ghanaian dishes, cold-pressed juices and fresh fruit, delivered across Tamale.

- **Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Lucide icons**
- **Supabase** PostgreSQL (menu, orders, reviews), Storage bucket `ramis-products`, Realtime live stock
- **Arkesel** SMS alerts (`src/app/api/sms/route.ts`)
- **Paystack** MoMo (MTN, Telecel Cash, AT Money) + card, or Pay on Delivery / Pickup
- **Works offline-first**: with no env vars it runs entirely on `localStorage`, then switches to Supabase automatically once keys are set.

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000  — offline preview admin PIN: 1702 (live sites use owner login)
```

## Connect Supabase

1. Create a project at supabase.com.
2. SQL Editor → paste `supabase/schema.sql` → **Run**. This creates tables, Row Level Security, Realtime, the `ramis-products` public bucket, the `place_order()` atomic stock function and the 10 seed items.
3. `cp .env.example .env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` (the legacy `..._ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` names also work).
4. Owner login: Supabase → Authentication → Users → **Add user** (tick *Auto Confirm User*). Put that email in section 3 of `supabase/migrations/2026-12-19_owner-login-and-safe-payments.sql` and run it. Also turn off *Allow new users to sign up* under Authentication → Sign In / Providers.
5. (Optional) Admin → Supabase & Vercel → **Sync local menu → Supabase** to push items/photos you edited in preview mode.

## Deploy to Vercel

Import the repo on vercel.com (framework auto-detected) or `vercel --prod`, and add the variables from `.env.example`.

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | public | Menu, reviews, Realtime |
| `SUPABASE_SECRET_KEY` | **server** | Orders, stock changes, photo uploads via `/api/orders` and `/api/admin` |
| `ARKESEL_API_KEY`, `ARKESEL_SENDER_ID` | server | SMS. Without a key, SMS are logged as "simulated" |
| `RAMIS_OWNER_PHONE` | server | Business phone for new-order alerts (or set it in Admin → SMS Alerts) |
| `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`, `PAYSTACK_SECRET_KEY` | public / server | Online MoMo & card, and the webhook signature check. Without them, live checkout offers pay on delivery only |

**Paystack webhook:** Paystack → Settings → API Keys & Webhooks → Live Webhook URL = `https://<your-site>/api/paystack/webhook`.

## How it fits together

| Path | What it does |
|---|---|
| `src/lib/store.tsx` | Single data layer: localStorage in preview, Supabase + Realtime when connected |
| `src/app/api/orders/route.ts` | Re-prices the cart server-side and calls `place_order()` (row-locked stock deduction). Pay on delivery: SMSes the owner. Online: saves the order as `awaiting_payment` and returns what checkout needs to open Paystack |
| `src/app/api/orders/confirm/route.ts` | After Paystack checkout: verifies the reference with Paystack, marks the order paid, SMSes the owner (once) |
| `src/app/api/orders/cancel/route.ts` | Customer cancels an unpaid online order; stock goes back |
| `src/app/api/paystack/webhook/route.ts` | Signed Paystack webhook: confirms paid orders even if the customer's phone drops off |
| `src/app/api/sms/route.ts` | Arkesel SMS: new order → owner, Out for Delivery → customer, test SMS |
| `src/app/api/admin/route.ts` | Owner-login-checked actions: stock, items, photo upload to Storage, order/payment status, owner phone |
| `src/app/privacy/page.tsx` | Privacy policy (needed for Google Play and the App Store) |
| `supabase/schema.sql` | Full schema, RLS, functions, Realtime, bucket, seed data |

### Security notes
- Customers (anon key) can only **read** the menu/reviews and **post** reviews. Orders, phone numbers, SMS logs and settings are reachable only through server routes using the service role.
- The owner console uses Supabase Auth. Every admin and SMS API call checks the signed-in user's token server-side and requires the user to be in `public.admins`. Add staff by creating their user and inserting them into `public.admins`.
- Online orders are saved before payment. Stock is held for 30 minutes; unpaid orders are then cancelled automatically and the stock returns. Payments are confirmed only after the server verifies them with Paystack (app call or signed webhook), and the owner SMS is sent exactly once.
- In localStorage preview mode, data lives only in that browser — it is for trying the app, not for taking real orders.

### Photos
Seed items use freely licensed photos from Wikimedia Commons, loaded through `Special:FilePath` (resized to 1200px). Each photo's Lightbox links to its Commons page, which carries the author and license credit those licenses require. Replace them with Rami's own photography from Admin → Stock & Photos → **Upload / Replace Photo** (stored in the `ramis-products` bucket). Any photo that fails to load falls back to a branded illustration.
