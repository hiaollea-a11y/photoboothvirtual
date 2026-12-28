-- Evermemory multi-tenant foundation
-- Run in Supabase SQL Editor. Review and test policies before production.

create extension if not exists pgcrypto;

create type public.event_status as enum ('draft','scheduled','active','expired','archived');
create type public.membership_role as enum ('owner','admin','editor','viewer');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.membership_role not null default 'owner',
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  slug text not null unique,
  couple_names text not null,
  event_date date,
  timezone text not null default 'UTC',
  locale text not null default 'en',
  status public.event_status not null default 'draft',
  welcome_title text,
  welcome_message text,
  branding_mode text not null default 'template' check (branding_mode in ('template','custom')),
  settings jsonb not null default '{
    "allow_camera": true,
    "allow_voice_message": true,
    "allow_guest_download": true,
    "max_photos_per_submission": 3,
    "max_voice_duration_seconds": 60,
    "gallery_visibility": "private",
    "photo_source": "camera"
  }'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.event_templates (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  template_key text not null,
  name text not null,
  config jsonb not null default '{}'::jsonb,
  is_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  unique (event_id, template_key)
);

create table public.guests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  display_name text not null,
  consented_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  guest_id uuid not null references public.guests(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','approved','rejected','deleted')),
  created_at timestamptz not null default now()
);

create table public.photo_assets (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  storage_path text not null unique,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  width integer,
  height integer,
  created_at timestamptz not null default now()
);

create table public.voice_messages (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique references public.submissions(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  storage_path text not null unique,
  duration_seconds integer,
  created_at timestamptz not null default now()
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  provider text not null default 'stripe',
  provider_customer_id text,
  provider_subscription_id text unique,
  plan_key text not null,
  status text not null default 'incomplete',
  current_period_end timestamptz,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index events_organization_idx on public.events(organization_id);
create index guests_event_idx on public.guests(event_id);
create index submissions_event_idx on public.submissions(event_id);
create index photo_assets_event_idx on public.photo_assets(event_id);
create index voice_messages_event_idx on public.voice_messages(event_id);

create or replace function public.is_org_member(target_org uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = target_org
      and m.user_id = auth.uid()
  );
$$;

alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.events enable row level security;
alter table public.event_templates enable row level security;
alter table public.guests enable row level security;
alter table public.submissions enable row level security;
alter table public.photo_assets enable row level security;
alter table public.voice_messages enable row level security;
alter table public.subscriptions enable row level security;
alter table public.audit_logs enable row level security;

create policy "members read own organizations"
on public.organizations for select
using (public.is_org_member(id));

create policy "members read own memberships"
on public.memberships for select
using (user_id = auth.uid() or public.is_org_member(organization_id));

create policy "members read own events"
on public.events for select
using (public.is_org_member(organization_id));

create policy "members manage own events"
on public.events for all
using (public.is_org_member(organization_id))
with check (public.is_org_member(organization_id));

create policy "members manage event templates"
on public.event_templates for all
using (exists (
  select 1 from public.events e
  where e.id = event_id and public.is_org_member(e.organization_id)
))
with check (exists (
  select 1 from public.events e
  where e.id = event_id and public.is_org_member(e.organization_id)
));

create policy "members read guests"
on public.guests for select
using (exists (
  select 1 from public.events e
  where e.id = event_id and public.is_org_member(e.organization_id)
));

create policy "members read submissions"
on public.submissions for select
using (exists (
  select 1 from public.events e
  where e.id = event_id and public.is_org_member(e.organization_id)
));

create policy "members read photos"
on public.photo_assets for select
using (exists (
  select 1 from public.events e
  where e.id = event_id and public.is_org_member(e.organization_id)
));

create policy "members read voice messages"
on public.voice_messages for select
using (exists (
  select 1 from public.events e
  where e.id = event_id and public.is_org_member(e.organization_id)
));

create policy "members read subscriptions"
on public.subscriptions for select
using (public.is_org_member(organization_id));

create policy "members read audit logs"
on public.audit_logs for select
using (organization_id is not null and public.is_org_member(organization_id));

-- IMPORTANT:
-- Do not add anonymous SELECT policies for guests, submissions, photos or voice messages.
-- Guest writes should be mediated by a server endpoint that validates event status,
-- consent, rate limits, MIME type, file size, and issues short-lived signed upload URLs.
-- Create a private Supabase Storage bucket named event-photos.
-- Storage object paths should be namespaced by event_id and validated server-side.
