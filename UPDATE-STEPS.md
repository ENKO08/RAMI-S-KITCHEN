# Rami's update — owner login, safe online payments, privacy page (19 Dec 2026)

This builds on the About page and Hubtel SMS updates (it uses `SiteFooter.tsx`, `src/lib/site.ts` and the new `src/lib/arkesel.ts`), so apply those first if you haven't. Its `.env.example` already includes the Hubtel settings.

Copy every file in this zip into your `ramis` project folder, keeping the same paths
(replace the old files). Then **delete** this one file, which is no longer used:

    src/app/api/paystack/verify/route.ts

## Files

| File | New or changed | What changed |
|---|---|---|
| `supabase/migrations/2026-12-19_owner-login-and-safe-payments.sql` | new | Database changes to run once (step 2 below) |
| `supabase/schema.sql` | changed | Same changes appended, for fresh installs |
| `src/lib/server.ts` | changed | Passcode removed; `requireAdmin()` checks the owner's Supabase login |
| `src/lib/supabase.ts` | changed | Keeps the owner signed in after a reload |
| `src/lib/store.tsx` | changed | Owner sign-in/out; online orders saved first, then confirmed |
| `src/lib/types.ts` | changed | New order statuses: awaiting payment, cancelled |
| `src/lib/orders.ts` | new | Mark-paid + owner SMS helper (SMS sent exactly once) |
| `src/lib/paystack.ts` | changed | Payment verification returns the order id; webhook signature check |
| `src/lib/generated/snippets.ts` | changed | Regenerated (shows the new SQL/SMS code in Admin) |
| `src/app/api/admin/route.ts` | changed | Requires owner login; frees stock from unpaid orders |
| `src/app/api/sms/route.ts` | changed | Requires owner login; can no longer be used to text anyone |
| `src/app/api/orders/route.ts` | changed | Online orders saved as "awaiting payment" before Paystack opens |
| `src/app/api/orders/confirm/route.ts` | new | Verifies the payment with Paystack and confirms the order |
| `src/app/api/orders/cancel/route.ts` | new | Customer cancels an unpaid order; stock goes back |
| `src/app/api/paystack/webhook/route.ts` | new | Paystack tells the site about payments directly |
| `src/app/privacy/page.tsx` | new | Privacy policy at /privacy (uses the phone numbers in `src/lib/site.ts`) |
| `src/components/admin/AdminArea.tsx` | changed | Email + password sign-in screen |
| `src/components/admin/OrdersPanel.tsx` | changed | Shows "Awaiting payment" / "Cancelled" orders; sales totals skip them |
| `src/components/admin/SetupPanel.tsx` | changed | Updated setup instructions |
| `src/components/Checkout.tsx` | changed | New payment flow with retry / cancel |
| `src/components/SiteFooter.tsx` | changed | Privacy link in the footer |
| `src/app/admin/page.tsx` | changed | Comment only (no more passcode) |
| `.env.example`, `README.md` | changed | Docs |

## Steps (about 10 minutes)

1. **Create your owner login.** Supabase → Authentication → Users → **Add user** → Create new user.
   Enter your email and a strong password, tick **Auto Confirm User**.
   Then Authentication → Sign In / Providers → turn **off** "Allow new users to sign up".
2. **Run the database changes.** Supabase → SQL Editor → open
   `supabase/migrations/2026-12-19_owner-login-and-safe-payments.sql`, replace `owner@example.com`
   near the bottom with your email, and click **Run**. The last result should list your email.
3. **Vercel → Settings → Environment Variables:**
   - Delete `ADMIN_PASSCODE` and `NEXT_PUBLIC_ADMIN_PASSCODE` (no longer used).
4. **Deploy** (push to GitHub, or `vercel --prod`).
5. **Test:** open https://ramis-kitchen.vercel.app/admin → sign in with your email and password. Place a pay-on-delivery order and check it arrives.
6. **When you turn on Paystack:** add `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` and `PAYSTACK_SECRET_KEY` on Vercel,
   and in Paystack → Settings → API Keys & Webhooks set the webhook URL to
   `https://ramis-kitchen.vercel.app/api/paystack/webhook`. Until then, checkout offers pay on delivery only.

## How online payment works now

1. Customer taps Pay → the order is saved as **Awaiting payment** and its stock is held.
2. Paystack opens. When it succeeds, the site asks Paystack to confirm the payment, and Paystack
   also calls the webhook. Whichever arrives first moves the order to **New** and texts Rami's (once).
3. If the customer closes Paystack, they can try again or cancel. Unpaid orders are cancelled
   automatically after 30 minutes and the stock goes back on the menu.
