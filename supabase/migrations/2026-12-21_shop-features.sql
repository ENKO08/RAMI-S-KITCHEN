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
