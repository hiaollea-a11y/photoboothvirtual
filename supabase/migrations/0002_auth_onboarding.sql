-- Create one private workspace and owner membership for each new auth user.
-- Safe to run more than once: the function is replaced and the trigger recreated.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_org_id uuid;
  user_name text;
  org_slug text;
begin
  user_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(new.email, 'member'), '@', 1)
  );

  org_slug := 'workspace-' || replace(new.id::text, '-', '');

  insert into public.organizations (name, slug)
  values (user_name || '''s Workspace', org_slug)
  returning id into new_org_id;

  insert into public.memberships (organization_id, user_id, role)
  values (new_org_id, new.id, 'owner');

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();
