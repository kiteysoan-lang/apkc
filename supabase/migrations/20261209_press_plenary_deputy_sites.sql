alter table public.deputies
  add column if not exists social_links jsonb not null default '{}'::jsonb;

alter table public.deputies
  drop constraint if exists deputies_social_links_object_check;
alter table public.deputies
  add constraint deputies_social_links_object_check
  check (jsonb_typeof(social_links) = 'object');

create table if not exists public.deputy_publications (
  id uuid primary key default gen_random_uuid(),
  deputy_id uuid not null references public.deputies(id) on delete cascade,
  category text not null check (category in ('achievement', 'intervention', 'news')),
  title text not null check (char_length(title) between 3 and 200),
  content text not null check (char_length(content) between 10 and 5000),
  image_url text,
  source_url text,
  is_published boolean not null default true,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists deputy_publications_public_feed_idx
  on public.deputy_publications (deputy_id, published_at desc)
  where is_published;

drop trigger if exists deputy_publications_set_updated_at on public.deputy_publications;
create trigger deputy_publications_set_updated_at
  before update on public.deputy_publications
  for each row execute function public.set_updated_at();

create table if not exists public.plenary_registrations (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 160),
  organization text check (organization is null or char_length(organization) <= 200),
  email text check (email is null or char_length(email) <= 254),
  phone text check (phone is null or char_length(phone) between 5 and 30),
  requested_date date,
  attendee_count integer not null check (attendee_count between 1 and 100),
  purpose text check (purpose is null or char_length(purpose) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'contacted', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plenary_registrations_contact_required check (email is not null or phone is not null)
);

drop trigger if exists plenary_registrations_set_updated_at on public.plenary_registrations;
create trigger plenary_registrations_set_updated_at
  before update on public.plenary_registrations
  for each row execute function public.set_updated_at();

alter table public.deputy_publications enable row level security;
alter table public.plenary_registrations enable row level security;

drop policy if exists "Public reads published deputy posts" on public.deputy_publications;
create policy "Public reads published deputy posts" on public.deputy_publications
  for select to anon, authenticated
  using (
    (is_published and exists (
      select 1 from public.deputies d where d.id = deputy_id and d.is_active
    ))
    or exists (
      select 1 from public.deputies d
      where d.id = deputy_id and d.profile_id = (select auth.uid())
    )
    or public.is_moderator()
  );

drop policy if exists "Deputy creates own posts" on public.deputy_publications;
create policy "Deputy creates own posts" on public.deputy_publications
  for insert to authenticated
  with check (
    exists (
      select 1 from public.deputies d
      where d.id = deputy_id and d.profile_id = (select auth.uid()) and d.is_active
    )
  );

drop policy if exists "Deputy updates own posts" on public.deputy_publications;
create policy "Deputy updates own posts" on public.deputy_publications
  for update to authenticated
  using (
    exists (
      select 1 from public.deputies d
      where d.id = deputy_id and d.profile_id = (select auth.uid()) and d.is_active
    )
    or public.is_moderator()
  )
  with check (
    exists (
      select 1 from public.deputies d
      where d.id = deputy_id and d.profile_id = (select auth.uid()) and d.is_active
    )
    or public.is_moderator()
  );

drop policy if exists "Deputy deletes own posts" on public.deputy_publications;
create policy "Deputy deletes own posts" on public.deputy_publications
  for delete to authenticated
  using (
    exists (
      select 1 from public.deputies d
      where d.id = deputy_id and d.profile_id = (select auth.uid()) and d.is_active
    )
    or public.is_moderator()
  );

create or replace function public.protect_deputy_public_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_admin() or current_user in ('postgres', 'supabase_admin') then
    return new;
  end if;

  if old.profile_id = (select auth.uid())
     and old.is_active
     and new.profile_id is not distinct from old.profile_id
     and new.is_active is not distinct from old.is_active
     and (to_jsonb(new) - array['bio', 'social_links'])
         is not distinct from (to_jsonb(old) - array['bio', 'social_links']) then
    return new;
  end if;

  raise exception 'Un député peut uniquement modifier sa biographie et ses liens officiels.';
end;
$$;

drop trigger if exists protect_deputy_public_profile_trigger on public.deputies;
create trigger protect_deputy_public_profile_trigger
  before update on public.deputies
  for each row execute function public.protect_deputy_public_profile();

drop policy if exists "Public submits plenary registration" on public.plenary_registrations;
create policy "Public submits plenary registration" on public.plenary_registrations
  for insert to anon, authenticated
  with check (status = 'pending');

drop policy if exists "Moderators manage plenary registrations" on public.plenary_registrations;
create policy "Moderators manage plenary registrations" on public.plenary_registrations
  for all to authenticated
  using (public.is_moderator())
  with check (public.is_moderator());

drop policy if exists "Deputy updates own public profile" on public.deputies;
create policy "Deputy updates own public profile" on public.deputies
  for update to authenticated
  using (profile_id = (select auth.uid()) and is_active)
  with check (profile_id = (select auth.uid()) and is_active);

grant select on public.deputy_publications to anon, authenticated;
grant insert, update, delete on public.deputy_publications to authenticated;
grant update (bio, social_links) on public.deputies to authenticated;

revoke insert on public.plenary_registrations from anon, authenticated;
grant insert (full_name, organization, email, phone, requested_date, attendee_count, purpose)
  on public.plenary_registrations to anon, authenticated;
grant select, update on public.plenary_registrations to authenticated;
