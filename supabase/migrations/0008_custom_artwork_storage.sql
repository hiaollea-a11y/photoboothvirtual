-- Custom artwork entitlement and public delivery bucket.
-- Uploads are performed only by authenticated server routes using service_role.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-artworks', 'event-artworks', true, 8388608, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set
  public = true,
  file_size_limit = 8388608,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public read is intentional: artwork is a frame asset, not guest-submitted media.
drop policy if exists "public can view event artwork" on storage.objects;
create policy "public can view event artwork"
on storage.objects for select to anon, authenticated
using (bucket_id = 'event-artworks');

revoke insert, update, delete on storage.objects from anon, authenticated;
