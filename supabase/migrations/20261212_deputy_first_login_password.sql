alter table public.profiles
  add column if not exists must_change_password boolean not null default false;

create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role is distinct from old.role
     or new.id is distinct from old.id
     or new.must_change_password is distinct from old.must_change_password then
    if current_user in ('postgres', 'supabase_admin', 'service_role') or public.is_admin() then
      return new;
    end if;
    raise exception 'Seul un administrateur peut modifier les rôles et les privilèges du profil.';
  end if;
  return new;
end;
$$;

create or replace function public.protect_deputy_public_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_admin() or current_user in ('postgres', 'supabase_admin', 'service_role') then
    return new;
  end if;

  if old.profile_id = (select auth.uid())
     and old.is_active
     and new.profile_id is not distinct from old.profile_id
     and new.is_active is not distinct from old.is_active
     and (to_jsonb(new) - array[
       'bio', 'social_links', 'birth_date', 'birth_territory', 'profession',
       'other_assembly_functions', 'parliamentary_assistant', 'office_address',
       'constituency_address', 'office_phone', 'parliamentary_commission',
       'commission_url'
     ])
         is not distinct from (to_jsonb(old) - array[
           'bio', 'social_links', 'birth_date', 'birth_territory', 'profession',
           'other_assembly_functions', 'parliamentary_assistant', 'office_address',
           'constituency_address', 'office_phone', 'parliamentary_commission',
           'commission_url'
         ]) then
    return new;
  end if;

  raise exception 'Un député peut uniquement modifier les renseignements publics de son profil.';
end;
$$;
