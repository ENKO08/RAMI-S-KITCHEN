-- =====================================================================
-- Rami's — Kitchen • Fresh Fruits • Juices (Tamale, Ghana)
-- Supabase / PostgreSQL schema. Paste into Supabase → SQL Editor → Run.
-- Safe to re-run.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Menu ----------
create table if not exists public.menu_items (
  id          text primary key,
  name        text not null,
  category    text not null check (category in ('dishes','juices','fruits')),
  description text not null default '',
  price       numeric(10,2) not null check (price >= 0),
  unit        text not null default '',
  stock       integer not null default 0 check (stock >= 0),
  image_url   text not null default '',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------- Orders ----------
create table if not exists public.orders (
  id                uuid primary key default gen_random_uuid(),
  customer_name     text not null,
  customer_phone    text not null,
  zone_id           text not null,
  zone_label        text not null,
  delivery_fee      numeric(10,2) not null default 0,
  landmark          text not null default '',
  items             jsonb not null,
  subtotal          numeric(10,2) not null,
  total             numeric(10,2) not null,
  payment_method    text not null check (payment_method in ('online','on_delivery')),
  payment_status    text not null default 'pending' check (payment_status in ('paid','pending')),
  payment_reference text,
  status            text not null default 'new' check (status in ('new','preparing','out_for_delivery','completed')),
  created_at        timestamptz not null default now()
);
create index if not exists orders_created_idx on public.orders (created_at desc);

-- ---------- Reviews ----------
create table if not exists public.reviews (
  id            uuid primary key default gen_random_uuid(),
  customer_name text not null check (char_length(customer_name) between 1 and 80),
  area          text not null default 'Tamale',
  rating        integer not null check (rating between 1 and 5),
  comment       text not null default '' check (char_length(comment) <= 600),
  order_id      uuid references public.orders(id) on delete set null,
  verified      boolean not null default false,
  created_at    timestamptz not null default now()
);

-- A review is "verified" only when it points at a real order.
create or replace function public.reviews_set_verified() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.verified := new.order_id is not null and exists (select 1 from public.orders o where o.id = new.order_id);
  return new;
end $$;
drop trigger if exists reviews_verified on public.reviews;
create trigger reviews_verified before insert on public.reviews
  for each row execute function public.reviews_set_verified();

-- ---------- SMS log & settings (server only) ----------
create table if not exists public.sms_log (
  id         uuid primary key default gen_random_uuid(),
  recipient  text not null,
  message    text not null,
  kind       text not null,
  status     text not null,
  detail     text,
  created_at timestamptz not null default now()
);

create table if not exists public.app_settings (
  key   text primary key,
  value text not null
);

-- ---------- Atomic order placement (called by /api/orders with the service role) ----------
create or replace function public.place_order(p jsonb) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  line  jsonb;
  mi    public.menu_items;
  qty   integer;
  lines jsonb := '[]'::jsonb;
  sub   numeric := 0;
  o     public.orders;
begin
  for line in select * from jsonb_array_elements(p->'items') loop
    qty := (line->>'qty')::int;
    select * into mi from public.menu_items
      where id = line->>'item_id' and is_active for update;
    if not found then raise exception 'ITEM_NOT_FOUND:%', line->>'item_id'; end if;
    if qty < 1 or mi.stock < qty then raise exception 'OUT_OF_STOCK:%', mi.name; end if;
    update public.menu_items set stock = stock - qty where id = mi.id;
    lines := lines || jsonb_build_object('item_id', mi.id, 'name', mi.name, 'price', mi.price, 'qty', qty);
    sub := sub + mi.price * qty;
  end loop;

  insert into public.orders (customer_name, customer_phone, zone_id, zone_label, delivery_fee, landmark,
                             items, subtotal, total, payment_method, payment_status, payment_reference)
  values (p->>'customer_name', p->>'customer_phone', p->>'zone_id', p->>'zone_label',
          (p->>'delivery_fee')::numeric, coalesce(p->>'landmark', ''), lines, sub,
          sub + (p->>'delivery_fee')::numeric, p->>'payment_method',
          coalesce(p->>'payment_status', 'pending'), p->>'payment_reference')
  returning * into o;
  return o;
end $$;

create or replace function public.adjust_stock(p_id text, p_delta integer) returns public.menu_items
language sql security definer set search_path = public as $$
  update public.menu_items set stock = greatest(0, stock + p_delta) where id = p_id returning *;
$$;

revoke all on function public.place_order(jsonb)           from public, anon, authenticated;
revoke all on function public.adjust_stock(text, integer)  from public, anon, authenticated;
grant execute on function public.place_order(jsonb)          to service_role;
grant execute on function public.adjust_stock(text, integer) to service_role;

-- ---------- API access (explicit, for projects that don't grant table access by default) ----------
grant usage on schema public to anon, authenticated, service_role;
grant select on public.menu_items, public.reviews to anon, authenticated;
grant insert on public.reviews to anon, authenticated;
grant all on public.menu_items, public.orders, public.reviews, public.sms_log, public.app_settings to service_role;

-- ---------- Row Level Security ----------
alter table public.menu_items   enable row level security;
alter table public.orders       enable row level security;
alter table public.reviews      enable row level security;
alter table public.sms_log      enable row level security;
alter table public.app_settings enable row level security;

drop policy if exists "menu is public"            on public.menu_items;
drop policy if exists "reviews are public"        on public.reviews;
drop policy if exists "customers can post review" on public.reviews;
create policy "menu is public"            on public.menu_items for select using (true);
create policy "reviews are public"        on public.reviews    for select using (true);
create policy "customers can post review" on public.reviews    for insert to anon, authenticated
  with check (rating between 1 and 5);
-- orders, sms_log and app_settings: no anon policies → only the service role (server routes) can touch them.

-- ---------- Realtime (live stock + new reviews) ----------
do $$ begin
  alter publication supabase_realtime add table public.menu_items;
exception when duplicate_object or undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.reviews;
exception when duplicate_object or undefined_object then null; end $$;

-- ---------- Storage bucket for product photography ----------
-- If your project blocks this, create a PUBLIC bucket named ramis-products under Storage instead.
do $$ begin
  insert into storage.buckets (id, name, public)
  values ('ramis-products', 'ramis-products', true)
  on conflict (id) do update set public = true;
exception when others then
  raise notice 'Could not create the ramis-products bucket from SQL (%). Create it in Storage → New bucket (Public).', sqlerrm;
end $$;

-- ---------- Seed menu (10 items) ----------
insert into public.menu_items (id, name, category, description, price, unit, stock, image_url) values
 ('dish-fried-rice-chicken','Fried Rice & Grilled Chicken','dishes','Smoky Ghanaian-style fried rice with mixed vegetables, a charcoal-grilled chicken leg, shito and fresh salad.',55,'1 full plate',24,'https://commons.wikimedia.org/wiki/Special:FilePath/Ghanaian_Fried_Rice_%26_Chicken.jpg?width=1200'),
 ('dish-rice-kontomire','Plain Rice & Kontomire Stew (Palava Sauce)','dishes','Fluffy white rice with rich kontomire (cocoyam leaf) stew cooked in palm oil with egusi, smoked fish and boiled egg.',50,'1 full plate',18,'https://commons.wikimedia.org/wiki/Special:FilePath/%E2%80%9CKontomire%E2%80%9D_stew_with_%E2%80%9CAgushi%E2%80%9D.jpg?width=1200'),
 ('dish-kenkey-fish','Ga Kenkey with Fried Fish & Pepper','dishes','Two balls of Ga kenkey, crispy fried fish, freshly ground pepper with onions and tomatoes, and shito on the side.',45,'2 balls + fish',4,'https://commons.wikimedia.org/wiki/Special:FilePath/Kenkey%2C_fried_fish%2C_sardines%2C_shitor.jpg?width=1200'),
 ('juice-sobolo','1702 Fruity Sobolo','juices','Our signature hibiscus (bissap) drink, cold-steeped with pineapple, ginger, cloves and a hint of mint. Served chilled.',18,'500 ml bottle',40,'https://commons.wikimedia.org/wiki/Special:FilePath/Zobo_%28hibiscus_drink_or_hibiscus_tea%29.jpg?width=1200'),
 ('juice-pineapple-mint','Fresh Pineapple Mint Cooler','juices','Cold-pressed sweet Ghanaian pineapple blended with garden mint and lime. No added sugar.',20,'500 ml bottle',30,'https://commons.wikimedia.org/wiki/Special:FilePath/Preparing_pineapple_juice_in_Abidjan_in_C%C3%B4te_d%27Ivoire_%281%29.jpg?width=1200'),
 ('juice-wellness-shot','Pineapple, Ginger & Turmeric Wellness Shot','juices','A fiery immune-boosting shot of cold-pressed pineapple, fresh ginger root, turmeric and black pepper.',25,'4 × 60 ml shots',3,'https://commons.wikimedia.org/wiki/Special:FilePath/Ginger_Juice%2C_with_other_Herbs._Traditional_Congolese_Juice_to_treat_Cold_Cough_and_Sore_Throat.jpg?width=1200'),
 ('juice-mango','Fresh Pure Mango Smoothie Juice','juices','Thick and creamy smoothie made from ripe Northern Region mangoes, nothing else added.',22,'500 ml bottle',26,'https://commons.wikimedia.org/wiki/Special:FilePath/Fresh-mango-smoothie_01.jpg?width=1200'),
 ('fruit-pineapple','Whole Sweet Ghanaian Pineapple','fruits','Hand-picked sugarloaf pineapple, ripe and ready to eat. We can peel and slice it for you on request.',25,'1 whole fruit',15,'https://commons.wikimedia.org/wiki/Special:FilePath/Pineapple_fruit_2.jpg?width=1200'),
 ('fruit-red-apple','Crisp Red Apple','fruits','Sweet, crunchy red apples, washed and ready to eat.',10,'1 apple',60,'https://commons.wikimedia.org/wiki/Special:FilePath/Beautiful_red_apple.jpg?width=1200'),
 ('fruit-green-apple','Fresh Green Granny Smith Apple','fruits','Tart and refreshing Granny Smith apples, perfect for snacking or juicing.',10,'1 apple',0,'https://commons.wikimedia.org/wiki/Special:FilePath/Granny_smith_closeup.jpg?width=1200')
on conflict (id) do nothing;


-- =====================================================================
-- Rami's — owner login + "save the order first" payments
-- Run once in Supabase → SQL Editor. Safe to re-run.
-- =====================================================================

-- ---------- 1. Owner accounts (Supabase Auth) ----------
-- Only users listed here can open the Owner Admin. Nobody can read or write this
-- table from the browser; the server checks it with the secret key.
create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
grant all on public.admins to service_role;

-- ---------- 2. Orders: new statuses for online payments ----------
-- awaiting_payment: saved and stock reserved, Paystack not confirmed yet (kitchen should wait)
-- cancelled:        never paid (customer cancelled or 30 minutes passed); stock returned
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('awaiting_payment','new','preparing','out_for_delivery','completed','cancelled'));
alter table public.orders add column if not exists paid_at timestamptz;
create index if not exists orders_payment_reference_idx on public.orders (payment_reference);
create index if not exists orders_awaiting_idx on public.orders (created_at) where status = 'awaiting_payment';

-- place_order now accepts an optional status (the server passes 'awaiting_payment' for online orders).
create or replace function public.place_order(p jsonb) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  line  jsonb;
  mi    public.menu_items;
  qty   integer;
  lines jsonb := '[]'::jsonb;
  sub   numeric := 0;
  o     public.orders;
begin
  for line in select * from jsonb_array_elements(p->'items') loop
    qty := (line->>'qty')::int;
    select * into mi from public.menu_items
      where id = line->>'item_id' and is_active for update;
    if not found then raise exception 'ITEM_NOT_FOUND:%', line->>'item_id'; end if;
    if qty < 1 or mi.stock < qty then raise exception 'OUT_OF_STOCK:%', mi.name; end if;
    update public.menu_items set stock = stock - qty where id = mi.id;
    lines := lines || jsonb_build_object('item_id', mi.id, 'name', mi.name, 'price', mi.price, 'qty', qty);
    sub := sub + mi.price * qty;
  end loop;

  insert into public.orders (customer_name, customer_phone, zone_id, zone_label, delivery_fee, landmark,
                             items, subtotal, total, payment_method, payment_status, payment_reference, status)
  values (p->>'customer_name', p->>'customer_phone', p->>'zone_id', p->>'zone_label',
          (p->>'delivery_fee')::numeric, coalesce(p->>'landmark', ''), lines, sub,
          sub + (p->>'delivery_fee')::numeric, p->>'payment_method',
          coalesce(p->>'payment_status', 'pending'), p->>'payment_reference',
          coalesce(p->>'status', 'new'))
  returning * into o;
  return o;
end $$;

-- Marks an order paid. Returns the order only the FIRST time it becomes paid (so the
-- owner SMS is sent exactly once, whether the app or the Paystack webhook gets there first).
-- p_amount = null skips the amount check (used by the owner's "Mark paid" button).
create or replace function public.mark_order_paid(p_id uuid, p_reference text, p_amount numeric)
returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  o    public.orders;
  line jsonb;
begin
  select * into o from public.orders where id = p_id for update;
  if not found or o.payment_status = 'paid' then return null; end if;
  if p_amount is not null and p_amount + 0.001 < o.total then
    raise exception 'AMOUNT_TOO_LOW:% < %', p_amount, o.total;
  end if;
  -- Paid after it expired: take the stock again (never below zero) so the kitchen still makes it.
  if o.status = 'cancelled' then
    for line in select * from jsonb_array_elements(o.items) loop
      update public.menu_items set stock = greatest(0, stock - (line->>'qty')::int) where id = line->>'item_id';
    end loop;
  end if;
  update public.orders
     set payment_status    = 'paid',
         payment_reference = coalesce(p_reference, payment_reference),
         paid_at           = now(),
         status            = case when status in ('awaiting_payment','cancelled') then 'new' else status end
   where id = p_id
  returning * into o;
  return o;
end $$;

-- Cancels an unpaid online order and puts its stock back. Returns null if it can't be cancelled.
create or replace function public.cancel_unpaid_order(p_id uuid) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  o    public.orders;
  line jsonb;
begin
  select * into o from public.orders where id = p_id for update;
  if not found or o.status <> 'awaiting_payment' or o.payment_status = 'paid' then return null; end if;
  for line in select * from jsonb_array_elements(o.items) loop
    update public.menu_items set stock = stock + (line->>'qty')::int where id = line->>'item_id';
  end loop;
  update public.orders set status = 'cancelled' where id = p_id returning * into o;
  return o;
end $$;

-- Releases stock held by online orders that were never paid.
create or replace function public.release_stale_orders(p_minutes integer default 30) returns integer
language plpgsql security definer set search_path = public as $$
declare
  r record;
  n integer := 0;
begin
  for r in select id from public.orders
            where status = 'awaiting_payment' and payment_status = 'pending'
              and created_at < now() - make_interval(mins => p_minutes)
  loop
    if (public.cancel_unpaid_order(r.id)).id is not null then n := n + 1; end if;
  end loop;
  return n;
end $$;

revoke all on function public.place_order(jsonb)                     from public, anon, authenticated;
revoke all on function public.mark_order_paid(uuid, text, numeric)   from public, anon, authenticated;
revoke all on function public.cancel_unpaid_order(uuid)              from public, anon, authenticated;
revoke all on function public.release_stale_orders(integer)          from public, anon, authenticated;
grant execute on function public.place_order(jsonb)                   to service_role;
grant execute on function public.mark_order_paid(uuid, text, numeric) to service_role;
grant execute on function public.cancel_unpaid_order(uuid)            to service_role;
grant execute on function public.release_stale_orders(integer)        to service_role;

-- =====================================================================
-- Rami's — shop features: packages & plans, free delivery, coupon codes,
-- order notes and order tracking.
-- Run once in Supabase → SQL Editor (after the 2026-12-19 migration). Safe to re-run.
-- =====================================================================

-- ---------- 1. Packages & plans category + free delivery ----------
alter table public.menu_items drop constraint if exists menu_items_category_check;
alter table public.menu_items add constraint menu_items_category_check
  check (category in ('dishes','juices','fruits','packages'));
alter table public.menu_items add column if not exists free_delivery boolean not null default false;

-- ---------- 2. Orders: coupon discount + customer note ----------
alter table public.orders add column if not exists discount    numeric(10,2) not null default 0;
alter table public.orders add column if not exists coupon_code text;
alter table public.orders add column if not exists notes       text not null default '';
create index if not exists orders_phone_idx on public.orders (customer_phone, created_at desc);

-- ---------- 3. Coupons (owner-managed; never readable from the browser) ----------
create table if not exists public.coupons (
  code         text primary key check (code = upper(code) and char_length(code) between 3 and 24),
  kind         text not null check (kind in ('percent','amount')),
  value        numeric(10,2) not null check (value > 0),
  min_subtotal numeric(10,2) not null default 0 check (min_subtotal >= 0),
  active       boolean not null default true,
  expires_at   timestamptz,
  max_uses     integer check (max_uses is null or max_uses > 0),
  uses         integer not null default 0,
  created_at   timestamptz not null default now(),
  constraint coupons_percent_range check (kind <> 'percent' or value <= 100)
);
alter table public.coupons enable row level security;
grant all on public.coupons to service_role;

insert into public.coupons (code, kind, value, min_subtotal)
values ('WELCOME10', 'percent', 10, 50)
on conflict (code) do nothing;

-- ---------- 4. place_order: free delivery + coupon, all in one transaction ----------
-- Delivery is free when any item in the order has free_delivery. The coupon is checked
-- and its use counted under a row lock, so a limited coupon can't be over-used.
create or replace function public.place_order(p jsonb) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  line  jsonb;
  mi    public.menu_items;
  qty   integer;
  lines jsonb := '[]'::jsonb;
  sub   numeric := 0;
  free  boolean := false;
  fee   numeric := (p->>'delivery_fee')::numeric;
  c     public.coupons;
  v_code text := nullif(upper(regexp_replace(coalesce(p->>'coupon_code', ''), '\s', '', 'g')), '');
  disc  numeric := 0;
  o     public.orders;
begin
  for line in select * from jsonb_array_elements(p->'items') loop
    qty := (line->>'qty')::int;
    select * into mi from public.menu_items
      where id = line->>'item_id' and is_active for update;
    if not found then raise exception 'ITEM_NOT_FOUND:%', line->>'item_id'; end if;
    if qty < 1 or mi.stock < qty then raise exception 'OUT_OF_STOCK:%', mi.name; end if;
    update public.menu_items set stock = stock - qty where id = mi.id;
    lines := lines || jsonb_build_object('item_id', mi.id, 'name', mi.name, 'price', mi.price, 'qty', qty);
    sub := sub + mi.price * qty;
    free := free or mi.free_delivery;
  end loop;
  if free then fee := 0; end if;

  if v_code is not null then
    select * into c from public.coupons where coupons.code = v_code for update;
    if not found or not c.active then raise exception 'COUPON_INVALID:That coupon code isn''t valid.'; end if;
    if c.expires_at is not null and c.expires_at < now() then raise exception 'COUPON_INVALID:That coupon has expired.'; end if;
    if c.max_uses is not null and c.uses >= c.max_uses then raise exception 'COUPON_INVALID:That coupon has been fully used.'; end if;
    if sub < c.min_subtotal then raise exception 'COUPON_INVALID:This coupon needs an order of at least GH₵ %.', c.min_subtotal; end if;
    disc := round(least(sub, case when c.kind = 'percent' then sub * c.value / 100 else c.value end), 2);
    update public.coupons set uses = uses + 1 where coupons.code = c.code;
  end if;

  insert into public.orders (customer_name, customer_phone, zone_id, zone_label, delivery_fee, landmark,
                             items, subtotal, discount, coupon_code, total, notes,
                             payment_method, payment_status, payment_reference, status)
  values (p->>'customer_name', p->>'customer_phone', p->>'zone_id', p->>'zone_label',
          fee, coalesce(p->>'landmark', ''), lines, sub, disc, c.code,
          sub - disc + fee, left(coalesce(p->>'notes', ''), 300), p->>'payment_method',
          coalesce(p->>'payment_status', 'pending'), p->>'payment_reference',
          coalesce(p->>'status', 'new'))
  returning * into o;
  return o;
end $$;

-- Cancelling an unpaid online order also gives its coupon use back.
create or replace function public.cancel_unpaid_order(p_id uuid) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  o    public.orders;
  line jsonb;
begin
  select * into o from public.orders where id = p_id for update;
  if not found or o.status <> 'awaiting_payment' or o.payment_status = 'paid' then return null; end if;
  for line in select * from jsonb_array_elements(o.items) loop
    update public.menu_items set stock = stock + (line->>'qty')::int where id = line->>'item_id';
  end loop;
  if o.coupon_code is not null then
    update public.coupons set uses = greatest(0, uses - 1) where code = o.coupon_code;
  end if;
  update public.orders set status = 'cancelled' where id = p_id returning * into o;
  return o;
end $$;

revoke all on function public.place_order(jsonb)          from public, anon, authenticated;
revoke all on function public.cancel_unpaid_order(uuid)   from public, anon, authenticated;
grant execute on function public.place_order(jsonb)        to service_role;
grant execute on function public.cancel_unpaid_order(uuid) to service_role;

-- ---------- 5. Seed packages & plans (edit prices in Admin → Stock & Photos) ----------
insert into public.menu_items (id, name, category, description, price, unit, stock, image_url, free_delivery) values
 ('pack-weekly-juice','Weekly Juice Plan (5 bottles)','packages','One chilled 500 ml bottle delivered every weekday, Monday to Friday. Mix sobolo, pineapple mint and mango; tell us your flavours in the order note. Free delivery.',90,'per week • 5 × 500 ml',20,'https://commons.wikimedia.org/wiki/Special:FilePath/Zobo_%28hibiscus_drink_or_hibiscus_tea%29.jpg?width=1200',true),
 ('pack-monthly-juice','Monthly Juice Plan (20 bottles)','packages','A month of fresh juice: 20 chilled 500 ml bottles, one every weekday for four weeks. Best value per bottle. Free delivery.',320,'per month • 20 × 500 ml',15,'https://commons.wikimedia.org/wiki/Special:FilePath/Fresh-mango-smoothie_01.jpg?width=1200',true),
 ('pack-weekly-fruit','Weekly Fruit Bowl Plan (5 bowls)','packages','A freshly cut seasonal fruit bowl (pineapple, mango, watermelon, apple) delivered every weekday for a week. Free delivery.',110,'per week • 5 bowls',15,'https://commons.wikimedia.org/wiki/Special:FilePath/Pineapple_fruit_2.jpg?width=1200',true),
 ('pack-mixed-party','Mixed Party Pack','packages','For birthdays, meetings and get-togethers: 10 assorted 500 ml juices (sobolo, pineapple mint, mango) plus 2 whole sweet pineapples.',220,'10 juices + 2 pineapples',10,'https://commons.wikimedia.org/wiki/Special:FilePath/Preparing_pineapple_juice_in_Abidjan_in_C%C3%B4te_d%27Ivoire_%281%29.jpg?width=1200',false)
on conflict (id) do nothing;


-- ---------- 3. Make yourself the owner ----------
-- First create your login: Supabase → Authentication → Users → Add user → Create new user
-- (tick "Auto Confirm User"). Then put that email below and run this file.
insert into public.admins (user_id, email)
select id, email from auth.users where lower(email) = lower('owner@example.com')
on conflict (user_id) do nothing;

-- Check: this should list your email.
select email, created_at from public.admins;
