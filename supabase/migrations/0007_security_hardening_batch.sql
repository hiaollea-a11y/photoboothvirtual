-- Security hardening batch: role-scoped writes and cross-event media integrity.
-- Existing read access remains available to workspace members.

create or replace function public.is_org_admin(target_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    where m.organization_id = target_org
      and m.user_id = auth.uid()
      and m.role in ('owner'::public.membership_role, 'admin'::public.membership_role)
  );
$$;

revoke all on function public.is_org_admin(uuid) from public, anon;
grant execute on function public.is_org_admin(uuid) to authenticated;

-- Members may view events, but only owners/admins may create, update or delete them.
drop policy if exists "members manage own events" on public.events;
create policy "admins manage own events"
on public.events for all
using (public.is_org_admin(organization_id))
with check (public.is_org_admin(organization_id));

-- Preserve member read access to event templates while restricting writes.
drop policy if exists "members manage event templates" on public.event_templates;
create policy "members read event templates"
on public.event_templates for select
using (exists (
  select 1 from public.events e
  where e.id = event_id and public.is_org_member(e.organization_id)
));
create policy "admins manage event templates"
on public.event_templates for all
using (exists (
  select 1 from public.events e
  where e.id = event_id and public.is_org_admin(e.organization_id)
))
with check (exists (
  select 1 from public.events e
  where e.id = event_id and public.is_org_admin(e.organization_id)
));

-- Composite references prevent a submission/media row from being attached to
-- a guest or submission belonging to a different event. NOT VALID preserves
-- legacy rows while enforcing the relationship for all new writes.
create unique index if not exists guests_id_event_id_uidx
  on public.guests(id, event_id);
create unique index if not exists submissions_id_event_id_uidx
  on public.submissions(id, event_id);

alter table public.submissions
  add constraint submissions_guest_event_fkey
  foreign key (guest_id, event_id)
  references public.guests(id, event_id)
  not valid;

alter table public.photo_assets
  add constraint photo_assets_submission_event_fkey
  foreign key (submission_id, event_id)
  references public.submissions(id, event_id)
  not valid;

alter table public.voice_messages
  add constraint voice_messages_submission_event_fkey
  foreign key (submission_id, event_id)
  references public.submissions(id, event_id)
  not valid;

-- All stored media must remain inside its own event namespace.
alter table public.photo_assets
  add constraint photo_assets_storage_path_event_check
  check (storage_path like event_id::text || '/%')
  not valid;

alter table public.voice_messages
  add constraint voice_messages_storage_path_event_check
  check (storage_path like event_id::text || '/%')
  not valid;
