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

-- ---------- 3. Make yourself the owner ----------
-- First create your login: Supabase → Authentication → Users → Add user → Create new user
-- (tick "Auto Confirm User"). Then put that email below and run this file.
insert into public.admins (user_id, email)
select id, email from auth.users where lower(email) = lower('owner@example.com')
on conflict (user_id) do nothing;

-- Check: this should list your email.
select email, created_at from public.admins;
