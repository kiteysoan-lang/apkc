-- Migration pour les projets qui ont déjà appliqué le schéma initial du portail.
alter table public.deputies
  add column if not exists institutional_title text;

alter table public.parliamentary_updates
  drop constraint if exists parliamentary_updates_category_check;

alter table public.parliamentary_updates
  add constraint parliamentary_updates_category_check check (category in (
    'Textes inscrits à l’ordre du jour',
    'Textes adoptés',
    'Rapports d’information publiés',
    'Consultations citoyennes',
    'Édit provincial',
    'Plénière',
    'Communiqué'
  ));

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

alter table public.visit_requests enable row level security;

drop policy if exists "Le public transmet une demande de visite scolaire" on public.visit_requests;
create policy "Le public transmet une demande de visite scolaire" on public.visit_requests
  for insert to anon, authenticated
  with check (status = 'pending');

drop policy if exists "Le personnel consulte et traite les visites" on public.visit_requests;
create policy "Le personnel consulte et traite les visites" on public.visit_requests
  for all to authenticated
  using (public.is_moderator())
  with check (public.is_moderator());

drop trigger if exists visit_requests_set_updated_at on public.visit_requests;
create trigger visit_requests_set_updated_at
  before update on public.visit_requests
  for each row execute function public.set_updated_at();

revoke insert on public.visit_requests from anon, authenticated;
grant insert (school_name, contact_name, contact_phone, contact_email, student_count, student_level, preferred_date, message)
  on public.visit_requests to anon, authenticated;
grant select, update on public.visit_requests to authenticated;
