alter table public.deputies
  add column if not exists commission_url text,
  add column if not exists birth_date date,
  add column if not exists birth_territory text,
  add column if not exists profession text,
  add column if not exists other_assembly_functions text,
  add column if not exists parliamentary_assistant text,
  add column if not exists constituency_address text;

alter table public.deputy_videos
  drop constraint if exists deputy_videos_slot_check,
  add constraint deputy_videos_slot_check check (slot between 1 and 4),
  add column if not exists context text not null default 'plenary';

alter table public.deputy_videos
  drop constraint if exists deputy_videos_context_check,
  add constraint deputy_videos_context_check check (context in ('commission', 'plenary'));

create or replace function public.protect_deputy_public_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  editable_fields text[] := array[
    'bio', 'social_links', 'birth_date', 'birth_territory', 'profession',
    'other_assembly_functions', 'parliamentary_assistant', 'office_address',
    'constituency_address', 'office_phone', 'parliamentary_commission',
    'commission_url'
  ];
begin
  if public.is_admin() or current_user in ('postgres', 'supabase_admin') then
    return new;
  end if;

  if old.profile_id = (select auth.uid())
     and old.is_active
     and new.profile_id is not distinct from old.profile_id
     and new.is_active is not distinct from old.is_active
     and (to_jsonb(new) - editable_fields)
         is not distinct from (to_jsonb(old) - editable_fields) then
    return new;
  end if;

  raise exception 'Un député peut uniquement modifier les renseignements publics de son profil.';
end;
$$;

grant update (
  bio, social_links, birth_date, birth_territory, profession,
  other_assembly_functions, parliamentary_assistant, office_address,
  constituency_address, office_phone, parliamentary_commission, commission_url
) on public.deputies to authenticated;
