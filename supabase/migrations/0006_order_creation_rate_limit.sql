-- Global per-IP throttling for public order creation.
-- Keep this separate from guest_upload_attempts because orders are not tied to an event yet.

create table if not exists public.order_creation_attempts (
  id uuid primary key default gen_random_uuid(),
  ip_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists order_creation_attempts_ip_created_idx
  on public.order_creation_attempts (ip_hash, created_at desc);

alter table public.order_creation_attempts enable row level security;
revoke all on public.order_creation_attempts from public, anon, authenticated;
grant all on public.order_creation_attempts to service_role;

create or replace function public.consume_order_creation_attempt(
  p_ip_hash text,
  p_max_attempts integer default 5,
  p_window_seconds integer default 600
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt_count integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;

  if p_ip_hash is null or length(p_ip_hash) <> 64
     or p_max_attempts < 1 or p_max_attempts > 100
     or p_window_seconds < 60 or p_window_seconds > 3600 then
    raise exception 'Invalid rate limit arguments';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('order:' || p_ip_hash, 0)
  );

  delete from public.order_creation_attempts
  where ip_hash = p_ip_hash
    and created_at < now() - make_interval(secs => p_window_seconds);

  select count(*)::integer
    into v_attempt_count
  from public.order_creation_attempts
  where ip_hash = p_ip_hash
    and created_at >= now() - make_interval(secs => p_window_seconds);

  if v_attempt_count >= p_max_attempts then
    return false;
  end if;

  insert into public.order_creation_attempts (ip_hash)
  values (p_ip_hash);

  return true;
end;
$$;

revoke all on function public.consume_order_creation_attempt(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_order_creation_attempt(text, integer, integer)
  to service_role;
