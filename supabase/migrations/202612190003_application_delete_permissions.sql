drop policy if exists "staff applications" on public.joining_applications;

create policy "staff read applications"
on public.joining_applications
for select to authenticated
using (public.is_editor());

create policy "staff insert applications"
on public.joining_applications
for insert to authenticated
with check (public.is_editor());

create policy "staff update applications"
on public.joining_applications
for update to authenticated
using (public.is_editor())
with check (public.is_editor());

create policy "administrators delete applications"
on public.joining_applications
for delete to authenticated
using (public.is_administrator());

grant delete on public.joining_applications to authenticated;
