insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'project-images',
  'project-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read project images" on storage.objects;
create policy "Public can read project images"
on storage.objects for select to public
using (bucket_id = 'project-images');

drop policy if exists "Editors can upload project images" on storage.objects;
create policy "Editors can upload project images"
on storage.objects for insert to authenticated
with check (bucket_id = 'project-images' and public.is_editor());

drop policy if exists "Editors can update project images" on storage.objects;
create policy "Editors can update project images"
on storage.objects for update to authenticated
using (bucket_id = 'project-images' and public.is_editor())
with check (bucket_id = 'project-images' and public.is_editor());

drop policy if exists "Editors can delete project images" on storage.objects;
create policy "Editors can delete project images"
on storage.objects for delete to authenticated
using (bucket_id = 'project-images' and public.is_editor());
