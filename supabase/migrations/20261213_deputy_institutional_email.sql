alter table public.deputies
  add column if not exists institutional_email text;

do $$
begin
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
