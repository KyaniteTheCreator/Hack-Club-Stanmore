grant insert, update, delete on public.resources to authenticated;

create policy "staff manage resources"
on public.resources
for all
to authenticated
using (public.is_editor())
with check (public.is_editor());
