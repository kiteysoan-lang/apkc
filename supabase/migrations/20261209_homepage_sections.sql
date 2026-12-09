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
