-- Team Bergen? nettbutikk (merch)
-- Kjør hele filen i Supabase → SQL Editor. Den kan kjøres flere ganger.
-- Forutsetter at 0001_cms.sql er kjørt (is_editor() og set_updated_at()).
--
-- Sikkerhetsmodell:
--   * Alle kan lese aktive produkter og variantene deres.
--   * Bare redaktører kan endre produkter og lese ordrer.
--   * Ordrer skrives kun fra serveren med service role.
--
-- Alle beløp er i øre.

-- ---------------------------------------------------------------------------
-- Produkter
-- ---------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    constraint products_slug_check check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null
    constraint products_name_check check (length(trim(name)) > 0),
  description text not null default '',
  -- Stripe godtar ikke betalinger under 3 kroner.
  price_ore integer not null
    constraint products_price_check check (price_ore >= 300),
  image_url text,
  active boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- stock = null betyr ubegrenset lager.
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  name text not null
    constraint product_variants_name_check check (length(trim(name)) > 0),
  stock integer
    constraint product_variants_stock_check check (stock is null or stock >= 0),
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists product_variants_product_idx
  on public.product_variants (product_id, sort_order);

-- ---------------------------------------------------------------------------
-- Ordrer
-- ---------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'pending'
    constraint orders_status_check check (status in ('pending', 'paid', 'fulfilled', 'cancelled')),
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text,
  customer_name text,
  customer_email text,
  customer_phone text,
  delivery_method text not null
    constraint orders_delivery_method_check check (delivery_method in ('pickup', 'shipping')),
  shipping_address jsonb,
  shipping_ore integer not null default 0 check (shipping_ore >= 0),
  -- Varer + frakt
  total_ore integer not null check (total_ore >= 0),
  -- Settes hvis en vare ble utsolgt mellom checkout og betaling.
  oversold boolean not null default false,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists orders_created_idx on public.orders (created_at desc);

-- Navn og pris kopieres hit, slik at gamle ordrer ikke endres med produktet.
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  variant_id uuid references public.product_variants (id) on delete set null,
  product_name text not null,
  variant_name text,
  unit_price_ore integer not null check (unit_price_ore >= 0),
  quantity integer not null check (quantity > 0)
);

create index if not exists order_items_order_idx on public.order_items (order_id);

-- ---------------------------------------------------------------------------
-- updated_at-trigger
-- ---------------------------------------------------------------------------
drop trigger if exists set_updated_at on public.products;
create trigger set_updated_at before update on public.products
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Betalt ordre: status, kundeinfo og lager i én transaksjon.
-- Stripe kan sende samme hendelse flere ganger. Bare det første kallet setter
-- paid_at og trekker fra lager, resten returnerer 'already_paid'.
-- ---------------------------------------------------------------------------
create or replace function public.mark_order_paid(
  p_order_id uuid,
  p_session_id text,
  p_payment_intent_id text,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_shipping_address jsonb,
  p_total_ore integer
)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_item record;
  v_stock integer;
begin
  update public.orders
  set status = 'paid',
      paid_at = now(),
      stripe_checkout_session_id = p_session_id,
      stripe_payment_intent_id = p_payment_intent_id,
      customer_name = p_customer_name,
      customer_email = p_customer_email,
      customer_phone = p_customer_phone,
      shipping_address = p_shipping_address,
      total_ore = p_total_ore
  where id = p_order_id
    and paid_at is null
    and (stripe_checkout_session_id is null or stripe_checkout_session_id = p_session_id);

  if not found then
    if exists (
      select 1 from public.orders
      where id = p_order_id
        and paid_at is not null
        and stripe_checkout_session_id = p_session_id
    ) then
      return 'already_paid';
    end if;
    return 'not_found';
  end if;

  -- Fast rekkefølge på radlåsene hindrer vranglås mellom samtidige ordrer.
  for v_item in
    select variant_id, sum(quantity)::integer as quantity
    from public.order_items
    where order_id = p_order_id and variant_id is not null
    group by variant_id
    order by variant_id
  loop
    select stock into v_stock
    from public.product_variants
    where id = v_item.variant_id
    for update;

    if v_stock is not null then
      if v_stock < v_item.quantity then
        update public.orders set oversold = true where id = p_order_id;
      end if;
      update public.product_variants
      set stock = greatest(v_stock - v_item.quantity, 0)
      where id = v_item.variant_id;
    end if;
  end loop;

  return 'paid';
end;
$$;

revoke all on function public.mark_order_paid(uuid, text, text, text, text, text, jsonb, integer)
  from public, anon, authenticated;
grant execute on function public.mark_order_paid(uuid, text, text, text, text, text, jsonb, integer)
  to service_role;

-- ---------------------------------------------------------------------------
-- Grants (Data API eksponerer ikke nye tabeller automatisk)
-- ---------------------------------------------------------------------------
grant usage on schema public to service_role;
grant select, insert, update, delete
  on public.products, public.product_variants, public.orders, public.order_items
  to service_role;

grant select on public.products, public.product_variants to anon, authenticated;
grant insert, update, delete on public.products, public.product_variants to authenticated;

revoke all on public.orders, public.order_items from anon, authenticated;
grant select on public.orders, public.order_items to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- products
drop policy if exists "Alle kan lese aktive produkter" on public.products;
create policy "Alle kan lese aktive produkter" on public.products
  for select to anon, authenticated
  using (active or (select public.is_editor()));

drop policy if exists "Redaktører kan opprette produkter" on public.products;
create policy "Redaktører kan opprette produkter" on public.products
  for insert to authenticated with check ((select public.is_editor()));

drop policy if exists "Redaktører kan endre produkter" on public.products;
create policy "Redaktører kan endre produkter" on public.products
  for update to authenticated
  using ((select public.is_editor()))
  with check ((select public.is_editor()));

drop policy if exists "Redaktører kan slette produkter" on public.products;
create policy "Redaktører kan slette produkter" on public.products
  for delete to authenticated using ((select public.is_editor()));

-- product_variants: følger produktet. Deaktiverte varianter er lesbare, slik at
-- butikken kan skille «alle varianter er av» fra «produktet har ingen varianter».
drop policy if exists "Alle kan lese varianter av aktive produkter" on public.product_variants;
create policy "Alle kan lese varianter av aktive produkter" on public.product_variants
  for select to anon, authenticated
  using (
    exists (select 1 from public.products p where p.id = product_id and p.active)
    or (select public.is_editor())
  );

drop policy if exists "Redaktører kan opprette varianter" on public.product_variants;
create policy "Redaktører kan opprette varianter" on public.product_variants
  for insert to authenticated with check ((select public.is_editor()));

drop policy if exists "Redaktører kan endre varianter" on public.product_variants;
create policy "Redaktører kan endre varianter" on public.product_variants
  for update to authenticated
  using ((select public.is_editor()))
  with check ((select public.is_editor()));

drop policy if exists "Redaktører kan slette varianter" on public.product_variants;
create policy "Redaktører kan slette varianter" on public.product_variants
  for delete to authenticated using ((select public.is_editor()));

-- orders og order_items: kun lesing for redaktører. All skriving skjer med
-- service role, som ikke er underlagt RLS.
drop policy if exists "Redaktører kan lese ordrer" on public.orders;
create policy "Redaktører kan lese ordrer" on public.orders
  for select to authenticated using ((select public.is_editor()));

drop policy if exists "Redaktører kan lese ordrelinjer" on public.order_items;
create policy "Redaktører kan lese ordrelinjer" on public.order_items
  for select to authenticated using ((select public.is_editor()));
