update public.joining_applications
set club_role = case club_role
  when 'Organizer' then 'Admin'
  when 'Project Lead' then 'Member'
end
where club_role in ('Organizer', 'Project Lead');

alter table public.joining_applications
  drop constraint if exists joining_applications_club_role_check;

alter table public.joining_applications
  add constraint joining_applications_club_role_check
  check (club_role is null or club_role in ('Member', 'Visitor', 'Test', 'Admin'));

drop policy if exists "public insert application"
on public.joining_applications;

create policy "public insert application"
on public.joining_applications
for insert to anon
with check (status = 'pending' and club_role is null);

drop policy if exists "staff insert applications"
on public.joining_applications;

create policy "staff insert applications"
on public.joining_applications
for insert to authenticated
with check (public.is_administrator());
