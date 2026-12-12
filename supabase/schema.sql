-- Schéma du portail citoyen de l'Assemblée provinciale du Kongo-Central.
-- À exécuter dans le SQL Editor Supabase d'un projet neuf.

create table if not exists public.constituencies (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  type text not null check (type in ('Ville', 'Territoire')),
  sectors_communes text[] not null default '{}'
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'citizen' check (role in ('citizen', 'deputy', 'moderator', 'admin')),
  must_change_password boolean not null default false,
  constituency_id uuid references public.constituencies(id) on delete set null,
  phone_number text,
  avatar_url text,
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists must_change_password boolean not null default false;

create table if not exists public.deputies (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  full_name text not null,
  last_name text,
  post_name text,
  first_name text,
  constraint deputies_structured_name_fields_check
    check (
      (last_name is null and post_name is null and first_name is null)
      or (
        nullif(btrim(last_name), '') is not null
        and nullif(btrim(post_name), '') is not null
        and nullif(btrim(first_name), '') is not null
      )
    ),
  slug text not null,
  institutional_email text,
  constraint deputies_institutional_email_format_check
    check (institutional_email is null or institutional_email ~ '^[a-z0-9][a-z0-9._-]*@apkc[.]cd$'),
  institutional_title text,
    constraint deputies_bureau_position_check
      check (institutional_title is null or institutional_title in (
        'Président',
        'Vice-président',
        'Rapporteur',
        'Rapporteur adjoint',
        'Questeur'
      )),
  constituency_id uuid not null references public.constituencies(id) on delete restrict,
  political_party text,
  parliamentary_commission text,
  commission_url text,
  bio text,
  birth_date date,
  birth_territory text,
  profession text,
  other_assembly_functions text,
  parliamentary_assistant text,
  social_links jsonb not null default '{}'::jsonb check (jsonb_typeof(social_links) = 'object'),
  office_address text,
  constituency_address text,
  office_phone text,
  photo_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.deputies add column if not exists institutional_title text;
alter table public.deputies add column if not exists last_name text;
alter table public.deputies add column if not exists post_name text;
alter table public.deputies add column if not exists first_name text;
alter table public.deputies add column if not exists institutional_email text;
alter table public.deputies add column if not exists social_links jsonb not null default '{}'::jsonb;
alter table public.deputies add column if not exists slug text;
alter table public.deputies add column if not exists commission_url text;
alter table public.deputies add column if not exists birth_date date;
alter table public.deputies add column if not exists birth_territory text;
alter table public.deputies add column if not exists profession text;
alter table public.deputies add column if not exists other_assembly_functions text;
alter table public.deputies add column if not exists parliamentary_assistant text;
alter table public.deputies add column if not exists constituency_address text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.deputies'::regclass
      and conname = 'deputies_structured_name_fields_check'
  ) then
    alter table public.deputies
      add constraint deputies_structured_name_fields_check
      check (
        (last_name is null and post_name is null and first_name is null)
        or (
          nullif(btrim(last_name), '') is not null
          and nullif(btrim(post_name), '') is not null
          and nullif(btrim(first_name), '') is not null
        )
      );
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.deputies'::regclass
      and conname = 'deputies_institutional_email_format_check'
  ) then
    alter table public.deputies
      add constraint deputies_institutional_email_format_check
      check (institutional_email is null or institutional_email ~ '^[a-z0-9][a-z0-9._-]*@apkc[.]cd$');
  end if;
end;
$$;

create unique index if not exists deputies_institutional_email_unique
  on public.deputies (institutional_email)
  where institutional_email is not null;

create unique index if not exists deputies_active_bureau_position_unique
  on public.deputies (institutional_title)
  where is_active
    and institutional_title in (
      'Président',
      'Vice-président',
      'Rapporteur',
      'Rapporteur adjoint',
      'Questeur'
    );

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

create table if not exists public.deputy_videos (
  id uuid primary key default gen_random_uuid(),
  deputy_id uuid not null references public.deputies(id) on delete cascade,
  slot smallint not null check (slot between 1 and 4),
  title text not null check (char_length(title) between 3 and 160),
  youtube_url text not null check (youtube_url ~ '^https?://'),
  context text not null default 'plenary' check (context in ('commission', 'plenary')),
  created_at timestamptz not null default now(),
  unique (deputy_id, slot)
);
alter table public.deputy_videos drop constraint if exists deputy_videos_slot_check;
alter table public.deputy_videos add constraint deputy_videos_slot_check check (slot between 1 and 4);
alter table public.deputy_videos add column if not exists context text not null default 'plenary';
alter table public.deputy_videos drop constraint if exists deputy_videos_context_check;
alter table public.deputy_videos add constraint deputy_videos_context_check check (context in ('commission', 'plenary'));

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

create table if not exists public.grievances (
  id uuid primary key default gen_random_uuid(),
  tracking_code text not null unique,
  citizen_name text,
  citizen_phone text,
  constituency_id uuid not null references public.constituencies(id) on delete restrict,
  sector_commune text not null,
  category text not null check (category in (
    'Infrastructures & Routes', 'Eau & Électricité', 'Santé',
    'Éducation', 'Sécurité', 'Fiscalité & Administration', 'Environnement'
  )),
  title text not null check (char_length(title) between 5 and 120),
  description text not null check (char_length(description) between 15 and 3000),
  image_url text,
  status text not null default 'pending_moderation' check (status in (
    'pending_moderation', 'published', 'in_progress',
    'addressed_in_plenary', 'resolved', 'rejected'
  )),
  upvotes_count integer not null default 0 check (upvotes_count >= 0),
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.grievance_responses (
  id uuid primary key default gen_random_uuid(),
  grievance_id uuid not null references public.grievances(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete restrict,
  deputy_id uuid references public.deputies(id) on delete set null,
  response_text text not null check (char_length(response_text) between 1 and 5000),
  action_taken text,
  created_at timestamptz not null default now()
);

create table if not exists public.parliamentary_updates (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  summary text not null check (char_length(summary) between 1 and 5000),
  document_url text,
  category text not null check (category in (
    'Textes inscrits à l’ordre du jour', 'Textes adoptés',
    'Rapports d’information publiés', 'Consultations citoyennes',
    'Édit provincial', 'Plénière', 'Communiqué'
  )),
  published_at timestamptz not null default now()
);

create table if not exists public.visit_requests (
  id uuid primary key default gen_random_uuid(),
  school_name text not null check (char_length(school_name) between 2 and 200),
  contact_name text not null check (char_length(contact_name) between 1 and 160),
  contact_phone text not null check (char_length(contact_phone) between 5 and 30),
  contact_email text check (contact_email is null or char_length(contact_email) <= 254),
  student_count integer not null check (student_count between 1 and 300),
  student_level text not null check (char_length(student_level) between 1 and 120),
  preferred_date date,
  message text check (message is null or char_length(message) <= 1500),
  status text not null default 'pending' check (status in ('pending', 'contacted', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.parliamentary_updates
  drop constraint if exists parliamentary_updates_category_check;
alter table public.parliamentary_updates
  add constraint parliamentary_updates_category_check check (category in (
    'Textes inscrits à l’ordre du jour', 'Textes adoptés',
    'Rapports d’information publiés', 'Consultations citoyennes',
    'Édit provincial', 'Plénière', 'Communiqué'
  ));

-- Un compte Supabase Auth reçoit un profil citoyen par défaut.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone_number, constituency_id)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'phone_number', ''),
    nullif(new.raw_user_meta_data ->> 'constituency_id', '')::uuid
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = (select auth.uid())
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() = 'admin', false)
$$;

create or replace function public.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() in ('admin', 'moderator'), false)
$$;

create or replace function public.can_manage_grievance(target_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.grievances g
    join public.deputies d on d.constituency_id = g.constituency_id
    where g.id = target_id and d.profile_id = (select auth.uid()) and d.is_active
  )
$$;

create or replace function public.can_read_grievance_image(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.grievances g
    where g.id::text = (storage.foldername(object_name))[1]
      and g.is_public and g.status in ('published', 'in_progress', 'addressed_in_plenary', 'resolved')
  )
$$;

-- Empêche un utilisateur de s'accorder lui-même un rôle privilégié.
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

drop trigger if exists protect_profile_privileges_trigger on public.profiles;
create trigger protect_profile_privileges_trigger
  before update on public.profiles
  for each row execute function public.protect_profile_privileges();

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

  raise exception 'Un député peut uniquement modifier sa biographie et ses liens officiels.';
end;
$$;

drop trigger if exists protect_deputy_public_profile_trigger on public.deputies;
create trigger protect_deputy_public_profile_trigger
  before update on public.deputies
  for each row execute function public.protect_deputy_public_profile();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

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

drop trigger if exists visit_requests_set_updated_at on public.visit_requests;
create trigger visit_requests_set_updated_at
  before update on public.visit_requests
  for each row execute function public.set_updated_at();

drop trigger if exists deputy_publications_set_updated_at on public.deputy_publications;
create trigger deputy_publications_set_updated_at
  before update on public.deputy_publications
  for each row execute function public.set_updated_at();

drop trigger if exists plenary_registrations_set_updated_at on public.plenary_registrations;
create trigger plenary_registrations_set_updated_at
  before update on public.plenary_registrations
  for each row execute function public.set_updated_at();

drop trigger if exists grievances_set_updated_at on public.grievances;
create trigger grievances_set_updated_at
  before update on public.grievances
  for each row execute function public.set_updated_at();

-- Mise à jour atomique du compteur en cas d'ajout ou de retrait d'un appui.
create table if not exists public.grievance_votes (
  grievance_id uuid not null references public.grievances(id) on delete cascade,
  voter_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (grievance_id, voter_id)
);

create or replace function public.apply_grievance_vote_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.grievances set upvotes_count = upvotes_count + 1 where id = new.grievance_id;
    return new;
  end if;
  update public.grievances set upvotes_count = greatest(upvotes_count - 1, 0) where id = old.grievance_id;
  return old;
end;
$$;

drop trigger if exists grievance_votes_count_trigger on public.grievance_votes;
create trigger grievance_votes_count_trigger
  after insert or delete on public.grievance_votes
  for each row execute function public.apply_grievance_vote_count();

-- Soumission publique contrôlée : les champs de modération ne viennent jamais du navigateur.
create or replace function public.submit_grievance(
  p_constituency_id uuid,
  p_sector_commune text,
  p_category text,
  p_title text,
  p_description text,
  p_citizen_name text default null,
  p_citizen_phone text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid := gen_random_uuid();
  new_code text;
begin
  if length(trim(coalesce(p_sector_commune, ''))) not between 1 and 120 then
    raise exception 'La commune ou le secteur doit comporter entre 1 et 120 caractères.';
  end if;
  if not exists (select 1 from public.constituencies c where c.id = p_constituency_id) then
    raise exception 'La circonscription sélectionnée est invalide.';
  end if;
  loop
    new_code := 'KC-' || to_char(current_date, 'YYYY') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 24));
    exit when not exists (select 1 from public.grievances g where g.tracking_code = new_code);
  end loop;
  insert into public.grievances (
    id, tracking_code, constituency_id, sector_commune, category,
    title, description, citizen_name, citizen_phone, status, is_public
  ) values (
    new_id, new_code, p_constituency_id, trim(p_sector_commune), p_category,
    trim(p_title), trim(p_description), nullif(trim(p_citizen_name), ''),
    nullif(trim(p_citizen_phone), ''), 'pending_moderation', false
  );
  return jsonb_build_object('id', new_id, 'tracking_code', new_code);
end;
$$;

create or replace function public.attach_grievance_image(p_tracking_code text, p_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.grievances%rowtype;
begin
  select * into target from public.grievances where tracking_code = upper(trim(p_tracking_code)) for update;
  if not found or target.status <> 'pending_moderation' then
    raise exception 'Signalement introuvable ou non modifiable.';
  end if;
  if (storage.foldername(p_path))[1] <> target.id::text
     or not exists (
       select 1 from storage.objects o
       where o.bucket_id = 'grievance-evidence' and o.name = p_path
     ) then
    raise exception 'Le fichier ne correspond pas à ce signalement.';
  end if;
  update public.grievances set image_url = p_path where id = target.id;
end;
$$;

-- Le code de suivi est un secret de consultation : cette fonction ne révèle jamais les coordonnées.
create or replace function public.lookup_grievance(p_tracking_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when g.id is null then null else jsonb_build_object(
    'id', g.id,
    'tracking_code', g.tracking_code,
    'title', g.title,
    'description', g.description,
    'category', g.category,
    'status', g.status,
    'sector_commune', g.sector_commune,
    'constituency', c.name,
    'created_at', g.created_at,
    'responses', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'response_text', r.response_text,
        'action_taken', r.action_taken, 'created_at', r.created_at
      ) order by r.created_at desc)
      from public.grievance_responses r where r.grievance_id = g.id
    ), '[]'::jsonb)
  ) end
  from (select 1) as seed
  left join public.grievances g on g.tracking_code = upper(trim(p_tracking_code))
  left join public.constituencies c on c.id = g.constituency_id
$$;

create or replace function public.update_grievance_status(p_grievance_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_status text;
begin
  if p_status not in ('published', 'in_progress', 'addressed_in_plenary', 'resolved', 'rejected') then
    raise exception 'Statut demandé invalide.';
  end if;
  select status into current_status from public.grievances where id = p_grievance_id for update;
  if not found then raise exception 'Doléance introuvable.'; end if;

  if current_status = 'pending_moderation' then
    if not public.is_moderator() or p_status not in ('published', 'rejected') then
      raise exception 'Vous n''êtes pas autorisé à modérer cette doléance.';
    end if;
    update public.grievances set status = p_status, is_public = (p_status = 'published') where id = p_grievance_id;
  else
    if not public.is_moderator() and not public.can_manage_grievance(p_grievance_id) then
      raise exception 'Vous n''êtes pas autorisé à modifier cette doléance.';
    end if;
    if p_status = 'rejected' then
      if not public.is_moderator() then raise exception 'Seul un modérateur peut rejeter une doléance.'; end if;
      update public.grievances set status = p_status, is_public = false where id = p_grievance_id;
    else
      update public.grievances set status = p_status, is_public = true where id = p_grievance_id;
    end if;
  end if;
end;
$$;

-- Agrégats publics sans exposer les signalements en attente ni les coordonnées citoyennes.
create or replace function public.public_portal_stats()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'grievances_total', (select count(*) from public.grievances where status <> 'rejected'),
    'grievances_handled', (select count(*) from public.grievances where status in ('in_progress', 'addressed_in_plenary', 'resolved')),
    'updates_total', (select count(*) from public.parliamentary_updates where published_at <= now())
  )
$$;

alter table public.constituencies enable row level security;
alter table public.profiles enable row level security;
alter table public.deputies enable row level security;
alter table public.grievances enable row level security;
alter table public.grievance_responses enable row level security;
alter table public.parliamentary_updates enable row level security;
alter table public.visit_requests enable row level security;
alter table public.deputy_publications enable row level security;
alter table public.deputy_videos enable row level security;
alter table public.plenary_registrations enable row level security;
alter table public.grievance_votes enable row level security;

create policy "Circonscriptions visibles publiquement" on public.constituencies
  for select using (true);
create policy "Administration gère les circonscriptions" on public.constituencies
  for all using (public.is_admin()) with check (public.is_admin());

create policy "Lecture du profil personnel ou administration" on public.profiles
  for select using (id = (select auth.uid()) or public.is_moderator());
create policy "Utilisateur modifie son profil" on public.profiles
  for update using (id = (select auth.uid()) or public.is_admin())
  with check (id = (select auth.uid()) or public.is_admin());
create policy "Administration crée les profils" on public.profiles
  for insert with check (public.is_admin());
create policy "Administration supprime les profils" on public.profiles
  for delete using (public.is_admin());

create policy "Annuaire public des élus actifs" on public.deputies
  for select using (is_active or public.is_moderator());
create policy "Administration gère les élus" on public.deputies
  for all using (public.is_admin()) with check (public.is_admin());
create policy "Député met à jour son profil public" on public.deputies
  for update to authenticated
  using (profile_id = (select auth.uid()) and is_active)
  with check (profile_id = (select auth.uid()) and is_active);

create policy "Lecture publique des publications de députés" on public.deputy_publications
  for select to anon, authenticated
  using (
    (is_published and exists (select 1 from public.deputies d where d.id = deputy_id and d.is_active))
    or exists (select 1 from public.deputies d where d.id = deputy_id and d.profile_id = (select auth.uid()))
    or public.is_moderator()
  );
create policy "Député crée ses publications" on public.deputy_publications
  for insert to authenticated
  with check (
    exists (select 1 from public.deputies d where d.id = deputy_id and d.profile_id = (select auth.uid()) and d.is_active)
  );
create policy "Député modifie ses publications" on public.deputy_publications
  for update to authenticated
  using (
    exists (select 1 from public.deputies d where d.id = deputy_id and d.profile_id = (select auth.uid()) and d.is_active)
    or public.is_moderator()
  )
  with check (
    exists (select 1 from public.deputies d where d.id = deputy_id and d.profile_id = (select auth.uid()) and d.is_active)
    or public.is_moderator()
  );
create policy "Député supprime ses publications" on public.deputy_publications
  for delete to authenticated
  using (
    exists (select 1 from public.deputies d where d.id = deputy_id and d.profile_id = (select auth.uid()) and d.is_active)
    or public.is_moderator()
  );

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

create policy "Doléances publiques et dossiers autorisés" on public.grievances
  for select using (
    (is_public and status in ('published', 'in_progress', 'addressed_in_plenary', 'resolved'))
    or public.is_moderator()
    or public.can_manage_grievance(id)
  );

create policy "Réponses publiques ou accessibles au personnel" on public.grievance_responses
  for select using (
    exists (
      select 1 from public.grievances g
      where g.id = grievance_id and (
        (g.is_public and g.status in ('published', 'in_progress', 'addressed_in_plenary', 'resolved'))
        or public.is_moderator() or public.can_manage_grievance(g.id)
      )
    )
  );
create policy "Personnel publie les réponses officielles" on public.grievance_responses
  for insert with check (
    author_id = (select auth.uid())
    and (public.is_moderator() or (
      deputy_id is not null
      and exists (select 1 from public.deputies d where d.id = deputy_id and d.profile_id = (select auth.uid()) and d.is_active)
      and public.can_manage_grievance(grievance_id)
    ))
  );

create policy "Actualités publiées visibles" on public.parliamentary_updates
  for select using (published_at <= now() or public.is_moderator());
create policy "Administration gère les actualités" on public.parliamentary_updates
  for all using (public.is_moderator()) with check (public.is_moderator());

create policy "Le public transmet une demande de visite scolaire" on public.visit_requests
  for insert to anon, authenticated
  with check (status = 'pending');
create policy "Le personnel consulte et traite les visites" on public.visit_requests
  for all to authenticated
  using (public.is_moderator())
  with check (public.is_moderator());

create policy "Le public demande à assister à une plénière" on public.plenary_registrations
  for insert to anon, authenticated
  with check (status = 'pending');
create policy "Les modérateurs traitent les inscriptions aux plénières" on public.plenary_registrations
  for all to authenticated
  using (public.is_moderator())
  with check (public.is_moderator());

create policy "Un utilisateur consulte ses propres appuis" on public.grievance_votes
  for select using (voter_id = (select auth.uid()));
create policy "Un utilisateur appuie une doléance publique" on public.grievance_votes
  for insert with check (
    voter_id = (select auth.uid())
    and exists (
      select 1 from public.grievances g
      join public.profiles p on p.id = (select auth.uid())
      where g.id = grievance_id
        and g.is_public
        and g.status in ('published', 'in_progress', 'addressed_in_plenary', 'resolved')
        and p.constituency_id = g.constituency_id
    )
  );
create policy "Un utilisateur retire son appui" on public.grievance_votes
  for delete using (voter_id = (select auth.uid()));

-- Les preuves restent privées jusqu'à la publication du signalement.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('grievance-evidence', 'grievance-evidence', false, 12582912, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 12582912, allowed_mime_types = array['image/jpeg'];

create policy "Envoi anonyme de preuves image" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'grievance-evidence'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and metadata ->> 'mimetype' = 'image/jpeg'
  );
create policy "Lecture des preuves des doléances publiques" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'grievance-evidence' and public.can_read_grievance_image(name));

grant usage on schema public to anon, authenticated;
grant select on public.constituencies, public.deputies, public.grievances, public.grievance_responses, public.parliamentary_updates to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert on public.grievance_responses to authenticated;
grant select, insert, delete on public.grievance_votes to authenticated;
grant select, insert, update, delete on public.constituencies, public.deputies, public.parliamentary_updates to authenticated;
grant select on public.deputy_publications to anon, authenticated;
grant insert, update, delete on public.deputy_publications to authenticated;
grant select on public.deputy_videos to anon, authenticated;
grant insert, update, delete on public.deputy_videos to authenticated;
grant update (
  bio, social_links, birth_date, birth_territory, profession,
  other_assembly_functions, parliamentary_assistant, office_address,
  constituency_address, office_phone, parliamentary_commission, commission_url
) on public.deputies to authenticated;
revoke insert on public.visit_requests from anon, authenticated;
grant insert (school_name, contact_name, contact_phone, contact_email, student_count, student_level, preferred_date, message)
  on public.visit_requests to anon, authenticated;
grant select, update on public.visit_requests to authenticated;
revoke insert on public.plenary_registrations from anon, authenticated;
grant insert (full_name, organization, email, phone, requested_date, attendee_count, purpose)
  on public.plenary_registrations to anon, authenticated;
grant select, update on public.plenary_registrations to authenticated;
grant insert, select on storage.objects to anon, authenticated;

revoke all on function public.submit_grievance(uuid, text, text, text, text, text, text) from public;
revoke all on function public.attach_grievance_image(text, text) from public;
revoke all on function public.lookup_grievance(text) from public;
revoke all on function public.update_grievance_status(uuid, text) from public;
revoke all on function public.public_portal_stats() from public;
grant execute on function public.submit_grievance(uuid, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.attach_grievance_image(text, text) to anon, authenticated;
grant execute on function public.lookup_grievance(text) to anon, authenticated;
grant execute on function public.update_grievance_status(uuid, text) to authenticated;
grant execute on function public.public_portal_stats() to anon, authenticated;

-- Données de référence. Les subdivisions peuvent être complétées par l'administration.
insert into public.constituencies (name, type, sectors_communes) values
  ('Matadi', 'Ville', array['Matadi', 'Mvuzi', 'Nzanza']),
  ('Boma', 'Ville', array['Kabondo', 'Kalamu', 'Nzadi']),
  ('Kasangulu', 'Territoire', '{}'::text[]),
  ('Kimvula', 'Territoire', '{}'::text[]),
  ('Lukula', 'Territoire', '{}'::text[]),
  ('Luozi', 'Territoire', '{}'::text[]),
  ('Madimba', 'Territoire', '{}'::text[]),
  ('Mbanza-Ngungu', 'Territoire', '{}'::text[]),
  ('Moanda', 'Territoire', '{}'::text[]),
  ('Seke-Banza', 'Territoire', '{}'::text[]),
  ('Songololo', 'Territoire', '{}'::text[]),
  ('Tshela', 'Territoire', '{}'::text[])
on conflict (name) do update set type = excluded.type, sectors_communes = excluded.sectors_communes;
