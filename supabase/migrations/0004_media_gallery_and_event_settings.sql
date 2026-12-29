-- Evermemory media persistence, private gallery and guest upload throttling.
-- Run after 0001-0003. Bucket remains PRIVATE; guest writes go through server routes.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-photos', 'event-photos', false, 10485760,
  array['image/jpeg','image/png','image/webp','audio/webm','audio/ogg','audio/mp4','audio/mpeg'])
on conflict (id) do update set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.guest_upload_attempts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists guest_upload_attempts_event_ip_created_idx
  on public.guest_upload_attempts(event_id, ip_hash, created_at desc);
alter table public.guest_upload_attempts enable row level security;
revoke all on public.guest_upload_attempts from anon, authenticated;
grant all on public.guest_upload_attempts to service_role;

-- Storage paths are event_id/submission_id/file. Only workspace members may read.
drop policy if exists "workspace members read event media" on storage.objects;
create policy "workspace members read event media"
on storage.objects for select to authenticated
using (
  bucket_id = 'event-photos'
  and exists (
    select 1 from public.events e
    where e.id::text = (storage.foldername(name))[1]
      and public.is_org_member(e.organization_id)
  )
);

-- No anonymous storage policies are created. Server routes use the service-role key
-- only after checking event status, file type/size, consent and per-IP rate limits.

-- Activating an approved manual order publishes its guest link immediately.
-- Bronze remains photo-only; Silver and Gold allow voice messages by default.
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
  v_settings jsonb;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;

  select * into v_order from public.event_orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if v_order.status <> 'paid' then raise exception 'Payment must be manually verified before activation'; end if;
  if v_order.event_id is not null then return v_order.event_id; end if;
  if exists (
    select 1 from public.events e
    where e.organization_id = p_organization_id
      and e.status in ('draft'::public.event_status, 'scheduled'::public.event_status, 'active'::public.event_status)
  ) then raise exception 'This account already has an unfinished event'; end if;

  v_slug := trim(both '-' from regexp_replace(lower(v_order.couple_names), '[^a-z0-9]+', '-', 'g'));
  v_slug := left(coalesce(nullif(v_slug, ''), 'wedding'), 36) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v_settings := jsonb_build_object(
    'allow_camera', true,
    'allow_voice_message', v_order.package_key <> 'bronze',
    'allow_guest_download', true,
    'max_photos_per_submission', 3,
    'max_voice_duration_seconds', 60,
    'gallery_visibility', 'private',
    'photo_source', 'camera'
  );

  insert into public.events (organization_id, slug, couple_names, event_date, timezone, locale, status, package_key, settings)
  values (p_organization_id, v_slug, v_order.couple_names, v_order.event_date, 'Asia/Jakarta', 'id', 'active'::public.event_status, v_order.package_key, v_settings)
  returning id into v_event_id;

  update public.event_orders set organization_id = p_organization_id, event_id = v_event_id,
    status = 'active', payment_verified_at = coalesce(payment_verified_at, now()), updated_at = now()
  where id = p_order_id;
  return v_event_id;
end;
$$;
revoke all on function public.activate_manual_event_order(uuid, uuid) from public, anon, authenticated;
grant execute on function public.activate_manual_event_order(uuid, uuid) to service_role;
