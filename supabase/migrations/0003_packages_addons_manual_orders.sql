-- Evermemory: packages, add-ons and manual WhatsApp order workflow.
-- Apply only after reviewing the live schema. Do not rerun migration 0001.
-- No payment gateway, payment webhook, or automatic payment confirmation is used.

create extension if not exists pgcrypto;

create table if not exists public.event_packages (
  package_key text primary key,
  name text not null,
  price_idr integer not null check (price_idr > 0),
  features jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.event_packages (package_key, name, price_idr, features)
values
  ('bronze', 'Bronze', 250000, '{"photo_only":true,"voice_messages":false,"frame_designs_included":1,"qr_cards_included":100,"unlimited_qr_access":false,"photo_access_days":7,"unlimited_photos":true}'::jsonb),
  ('silver', 'Silver', 350000, '{"photo_only":false,"voice_messages":true,"frame_designs_included":2,"qr_cards_included":200,"unlimited_qr_access":true,"photo_access_days":10,"unlimited_photos":true}'::jsonb),
  ('gold', 'Gold', 450000, '{"photo_only":false,"voice_messages":true,"frame_designs_included":3,"qr_cards_included":300,"unlimited_qr_access":true,"photo_access_days":14,"unlimited_photos":true}'::jsonb)
on conflict (package_key) do update set
  name = excluded.name,
  price_idr = excluded.price_idr,
  features = excluded.features,
  updated_at = now();

create table if not exists public.event_addons (
  addon_key text primary key,
  name text not null,
  description text not null,
  price_idr integer not null check (price_idr > 0),
  unit_label text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.event_addons (addon_key, name, description, price_idr, unit_label)
values
  ('custom_frame', 'Custom Desain Frame', 'Desain frame khusus sesuai tema dan identitas pernikahan.', 25000, 'per desain'),
  ('extra_qr_100', 'Tambah Cetak QR', 'Tambahan 100 kartu QR untuk dibagikan kepada tamu.', 50000, 'per 100 pcs'),
  ('qr_x_banner', 'Cetak QR Banner X', 'Banner X berisi QR event agar tamu lebih mudah mengakses photobooth.', 100000, 'per banner')
on conflict (addon_key) do update set
  name = excluded.name,
  description = excluded.description,
  price_idr = excluded.price_idr,
  unit_label = excluded.unit_label,
  updated_at = now();

-- Orders are created by a server route using the service-role key.
-- Customers can order before creating an account; admin later links an order to a workspace.
create table if not exists public.event_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('EM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  customer_name text,
  customer_email text,
  customer_phone text,
  couple_names text not null,
  event_date date,
  package_key text not null references public.event_packages(package_key),
  package_price_idr integer not null check (package_price_idr > 0),
  addon_items jsonb not null default '[]'::jsonb,
  addon_total_idr integer not null default 0 check (addon_total_idr >= 0),
  total_price_idr integer not null check (total_price_idr > 0),
  status text not null default 'pending_whatsapp'
    check (status in ('pending_whatsapp','waiting_payment','payment_review','paid','active','cancelled')),
  whatsapp_opened_at timestamptz,
  payment_verified_at timestamptz,
  admin_notes text,
  organization_id uuid references public.organizations(id) on delete set null,
  event_id uuid unique references public.events(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_orders_total_matches check (total_price_idr = package_price_idr + addon_total_idr)
);

create index if not exists event_orders_created_idx on public.event_orders (created_at desc);
create index if not exists event_orders_status_idx on public.event_orders (status, created_at desc);
create index if not exists event_orders_email_idx on public.event_orders (lower(customer_email));

alter table public.events add column if not exists package_key text references public.event_packages(package_key);

alter table public.event_packages enable row level security;
alter table public.event_addons enable row level security;
alter table public.event_orders enable row level security;

drop policy if exists "public can read active event packages" on public.event_packages;
create policy "public can read active event packages" on public.event_packages
  for select to anon, authenticated using (is_active = true);

drop policy if exists "public can read active event addons" on public.event_addons;
create policy "public can read active event addons" on public.event_addons
  for select to anon, authenticated using (is_active = true);

-- No anon/authenticated policies on event_orders. All reads/writes go through
-- authenticated admin server routes or the trusted server-side order creation route.
grant select on public.event_packages, public.event_addons to anon, authenticated;
revoke insert, update, delete on public.event_packages, public.event_addons from anon, authenticated;
revoke all on public.event_orders from anon, authenticated;
grant all on public.event_orders to service_role;

-- One workspace can have many historical events, but only one unfinished event.
-- Existing duplicate open events must be reconciled before this index can be created.
create unique index if not exists events_one_open_event_per_org_idx
  on public.events (organization_id)
  where status in ('draft'::public.event_status, 'scheduled'::public.event_status, 'active'::public.event_status);

-- Admin-only activation. The server route must first verify the admin's email,
-- verify payment manually, resolve the customer's organization, then call this RPC.
create or replace function public.activate_manual_event_order(
  p_order_id uuid,
  p_organization_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.event_orders%rowtype;
  v_event_id uuid;
  v_slug text;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;

  select * into v_order
  from public.event_orders
  where id = p_order_id
  for update;

  if not found then raise exception 'Order not found'; end if;
  if v_order.status <> 'paid' then
    raise exception 'Admin must verify payment and mark the order paid before activation';
  end if;
  if v_order.event_id is not null then return v_order.event_id; end if;

  if exists (
    select 1 from public.events e
    where e.organization_id = p_organization_id
      and e.status in ('draft'::public.event_status, 'scheduled'::public.event_status, 'active'::public.event_status)
  ) then
    raise exception 'This account already has an unfinished event';
  end if;

  v_slug := trim(both '-' from regexp_replace(lower(v_order.couple_names), '[^a-z0-9]+', '-', 'g'));
  v_slug := left(coalesce(nullif(v_slug, ''), 'wedding'), 36) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);

  insert into public.events (organization_id, slug, couple_names, event_date, timezone, locale, status, package_key)
  values (p_organization_id, v_slug, v_order.couple_names, v_order.event_date, 'Asia/Jakarta', 'id', 'scheduled'::public.event_status, v_order.package_key)
  returning id into v_event_id;

  update public.event_orders
  set organization_id = p_organization_id,
      event_id = v_event_id,
      status = 'active',
      payment_verified_at = coalesce(payment_verified_at, now()),
      updated_at = now()
  where id = p_order_id;

  return v_event_id;
end;
$$;

revoke all on function public.activate_manual_event_order(uuid, uuid) from public, anon, authenticated;
grant execute on function public.activate_manual_event_order(uuid, uuid) to service_role;
