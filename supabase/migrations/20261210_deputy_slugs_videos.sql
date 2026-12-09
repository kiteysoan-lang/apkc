alter table public.deputies
  add column if not exists slug text;

with slug_candidates as (
  select
    id,
    trim(both '-' from regexp_replace(
      translate(lower(full_name), 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc'),
      '[^a-z0-9]+', '-', 'g'
    )) as base_slug,
    row_number() over (
      partition by trim(both '-' from regexp_replace(
        translate(lower(full_name), 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc'),
        '[^a-z0-9]+', '-', 'g'
      ))
      order by created_at, id
    ) as duplicate_number
  from public.deputies
)
update public.deputies d
set slug = case
  when c.duplicate_number = 1 and c.base_slug <> '' then c.base_slug
  else coalesce(nullif(c.base_slug, ''), 'depute') || '-' || left(d.id::text, 8)
end
from slug_candidates c
where c.id = d.id and (d.slug is null or d.slug = '');

alter table public.deputies alter column slug set not null;
create unique index if not exists deputies_slug_unique on public.deputies (slug);

create or replace function public.set_deputy_slug()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  base_slug text;
  candidate_slug text;
begin
  if tg_op = 'INSERT' or new.full_name is distinct from old.full_name or new.slug is null or btrim(new.slug) = '' then
    base_slug := trim(both '-' from regexp_replace(
      translate(lower(new.full_name), 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc'),
      '[^a-z0-9]+', '-', 'g'
    ));
    base_slug := coalesce(nullif(base_slug, ''), 'depute');
    candidate_slug := base_slug;

    if exists (
      select 1 from public.deputies d
      where d.slug = candidate_slug and d.id is distinct from new.id
    ) then
      candidate_slug := base_slug || '-' || left(new.id::text, 8);
    end if;
    new.slug := candidate_slug;
  end if;
  return new;
end;
$$;

drop trigger if exists set_deputy_slug_trigger on public.deputies;
create trigger set_deputy_slug_trigger
  before insert or update on public.deputies
  for each row execute function public.set_deputy_slug();

create table if not exists public.deputy_videos (
  id uuid primary key default gen_random_uuid(),
  deputy_id uuid not null references public.deputies(id) on delete cascade,
  slot smallint not null check (slot between 1 and 3),
  title text not null check (char_length(title) between 3 and 160),
  youtube_url text not null check (youtube_url ~ '^https?://'),
  created_at timestamptz not null default now(),
  unique (deputy_id, slot)
);

alter table public.deputy_videos enable row level security;

drop policy if exists "Public reads active deputy videos" on public.deputy_videos;
create policy "Public reads active deputy videos" on public.deputy_videos
  for select to anon, authenticated
  using (exists (select 1 from public.deputies d where d.id = deputy_id and d.is_active));

drop policy if exists "Deputy manages own videos" on public.deputy_videos;
create policy "Deputy manages own videos" on public.deputy_videos
  for all to authenticated
  using (
    exists (select 1 from public.deputies d where d.id = deputy_id and d.profile_id = (select auth.uid()) and d.is_active)
    or public.is_moderator()
  )
  with check (
    exists (select 1 from public.deputies d where d.id = deputy_id and d.profile_id = (select auth.uid()) and d.is_active)
    or public.is_moderator()
  );

grant select on public.deputy_videos to anon, authenticated;
grant insert, update, delete on public.deputy_videos to authenticated;
