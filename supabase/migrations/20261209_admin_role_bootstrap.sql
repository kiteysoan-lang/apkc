-- Autorise le SQL Editor / les migrations administratives à initialiser le premier admin.
-- Les utilisateurs de l'application restent soumis au contrôle public.is_admin().
create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.role is distinct from old.role or new.id is distinct from old.id)
     and current_user not in ('postgres', 'supabase_admin')
     and not public.is_admin() then
    raise exception 'Seul un administrateur peut modifier le rôle d''un profil.';
  end if;
  return new;
end;
$$;
