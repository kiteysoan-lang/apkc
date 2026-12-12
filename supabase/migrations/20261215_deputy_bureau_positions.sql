-- Limit Bureau titles to the official positions and prevent duplicate active assignments.
update public.deputies
set institutional_title = case lower(btrim(institutional_title))
  when 'président' then 'Président'
  when 'president' then 'Président'
  when 'vice-président' then 'Vice-président'
  when 'vice president' then 'Vice-président'
  when 'vice-présidente' then 'Vice-président'
  when 'vice presidente' then 'Vice-président'
  when 'rapporteur' then 'Rapporteur'
  when 'rapporteur adjoint' then 'Rapporteur adjoint'
  when 'questeur' then 'Questeur'
  else institutional_title
end
where institutional_title is not null
  and lower(btrim(institutional_title)) in (
    'président',
    'president',
    'vice-président',
    'vice president',
    'vice-présidente',
    'vice presidente',
    'rapporteur',
    'rapporteur adjoint',
    'questeur'
  );

do $$
declare
  duplicate_assignments text;
begin
  select string_agg(
    format('%s : %s', institutional_title, deputy_names),
    '; '
  )
  into duplicate_assignments
  from (
    select institutional_title, string_agg(full_name, ', ' order by full_name) as deputy_names
    from public.deputies
    where is_active
      and institutional_title in (
        'Président',
        'Vice-président',
        'Rapporteur',
        'Rapporteur adjoint',
        'Questeur'
      )
    group by institutional_title
    having count(*) > 1
  ) duplicates;

  if duplicate_assignments is not null then
    raise exception 'Plusieurs députés actifs occupent le même poste du Bureau : %', duplicate_assignments
      using hint = 'Corrigez ces attributions dans public.deputies.institutional_title, puis relancez cette migration.';
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.deputies'::regclass
      and conname = 'deputies_bureau_position_check'
  ) then
    alter table public.deputies
      add constraint deputies_bureau_position_check
      check (institutional_title is null or institutional_title in (
        'Président',
        'Vice-président',
        'Rapporteur',
        'Rapporteur adjoint',
        'Questeur'
      ))
      not valid;
  end if;
end;
$$;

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
