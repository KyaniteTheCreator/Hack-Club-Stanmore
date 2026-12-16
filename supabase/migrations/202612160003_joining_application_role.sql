alter table public.joining_applications
add column if not exists club_role text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'joining_applications_club_role_check'
      and conrelid = 'public.joining_applications'::regclass
  ) then
    alter table public.joining_applications
    add constraint joining_applications_club_role_check
    check (
      club_role is null or
      club_role in ('Member', 'Organizer', 'Project Lead', 'Visitor', 'Test')
    );
  end if;
end;
$$;
