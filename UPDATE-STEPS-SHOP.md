# Rami's update: shop features (packages & plans, coupons, order tracking)

Copy this folder's `src` and `supabase` over your project's, then:

1. **Supabase → SQL Editor:** paste and run `supabase/migrations/2026-12-21_shop-features.sql`
   (safe to re-run). It adds the Packages & Plans category, free delivery per item,
   coupon codes, order notes and the four starter packages. It also creates a
   `WELCOME10` coupon (10% off orders of GH₵ 50+); pause or delete it in Admin → Coupons.
2. Redeploy on Vercel. No new environment variables are needed.
3. Read through the new policy pages and change anything that doesn't match how you work:
   wording is in `src/content/policies.ts` (Help/FAQ, Delivery & returns, Refund policy, Terms).
4. Optional: add Rami's Facebook / Instagram / TikTok / X links and a public email in
   `src/lib/site.ts` (`socials`, `email`). Empty ones stay hidden.

## What's new
- Quantity picker on every product card and product view ("Add 3 to order").
- Packages & Plans: weekly/monthly juice and fruit plans plus a Mixed Party Pack, with
  free delivery on any order that contains a plan. Edit or add packages in
  Admin → Stock & Photos (category "Packages & Plans", tick "Free delivery").
- Coupon codes at checkout, checked again on the server when the order is saved.
  Owners create, pause and delete coupons in Admin → Coupons.
- Order note at checkout (flavours / delivery days for plans), shown in the Orders Inbox
  and the owner's new-order SMS.
- Track order page (/orders): orders placed on that device, plus lookup by
  order number + phone. Shows Received → Preparing → On the way → Delivered.
- Events & catering section with a WhatsApp quote button.
- New pages: /help, /delivery, /refunds, /terms. Bigger footer with these links and
  accepted payment methods. Header menu: Shop, Plans, Track order, About, Contact.

## Notes
- The mobile app isn't updated yet: it still works and can order packages, but it shows
  them only under "All" and has no coupon box or tracking screen.
- A coupon use is counted when the order is saved; if an online payment is abandoned and
  the order is cancelled, the use is given back.
