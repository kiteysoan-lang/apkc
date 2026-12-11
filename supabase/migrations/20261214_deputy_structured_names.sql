alter table public.deputies
  add column if not exists last_name text,
  add column if not exists post_name text,
  add column if not exists first_name text;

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
end;
$$;
