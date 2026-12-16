alter table public.project_submissions
add column if not exists owner_id uuid references auth.users(id) on delete set null;

create index if not exists project_submissions_owner_id_idx
on public.project_submissions(owner_id);

drop policy if exists "public insert project submission"
on public.project_submissions;

create policy "members create own project submissions"
on public.project_submissions for insert to authenticated
with check (
  owner_id = auth.uid()
  and review_status = 'pending'
  and exists (
    select 1
    from public.profiles
    where id = auth.uid() and disabled = false
  )
);

create policy "members read own project submissions"
on public.project_submissions for select to authenticated
using (
  owner_id = auth.uid()
  and exists (
    select 1
    from public.profiles
    where id = auth.uid() and disabled = false
  )
);

create policy "members update own project submissions"
on public.project_submissions for update to authenticated
using (
  owner_id = auth.uid()
  and exists (
    select 1
    from public.profiles
    where id = auth.uid() and disabled = false
  )
)
with check (owner_id = auth.uid() and review_status = 'pending');

create policy "applicants read own applications"
on public.joining_applications for select to authenticated
using (
  lower(email) = lower(auth.jwt()->>'email')
  and exists (
    select 1
    from public.profiles
    where id = auth.uid() and disabled = false
  )
);

create or replace function public.requeue_member_project_edit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() = old.owner_id and not public.is_editor() then
    new.review_status = 'pending';
    new.reviewed_at = null;
    new.reviewed_by = null;
  end if;
  return new;
end;
$$;

drop trigger if exists requeue_member_project_edit
on public.project_submissions;
create trigger requeue_member_project_edit
before update of
  project_name,
  creator_name,
  description,
  cover_image_url,
  additional_images,
  technologies,
  github_url,
  live_url
on public.project_submissions
for each row execute function public.requeue_member_project_edit();

create or replace function public.unpublish_member_project_edit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() = old.owner_id and not public.is_editor() then
    delete from public.published_projects
    where submission_id = old.id;
  end if;
  return new;
end;
$$;

drop trigger if exists unpublish_member_project_edit
on public.project_submissions;
create trigger unpublish_member_project_edit
after update of
  project_name,
  creator_name,
  description,
  cover_image_url,
  additional_images,
  technologies,
  github_url,
  live_url
on public.project_submissions
for each row execute function public.unpublish_member_project_edit();

drop policy if exists "Owners can upload project images"
on storage.objects;
create policy "Owners can upload project images"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'project-images'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (
    select 1
    from public.project_submissions
    where id::text = (storage.foldername(name))[2]
      and owner_id = auth.uid()
  )
);

drop policy if exists "Owners can update project images"
on storage.objects;
create policy "Owners can update project images"
on storage.objects for update to authenticated
using (
  bucket_id = 'project-images'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (
    select 1
    from public.project_submissions
    where id::text = (storage.foldername(name))[2]
      and owner_id = auth.uid()
  )
)
with check (
  bucket_id = 'project-images'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (
    select 1
    from public.project_submissions
    where id::text = (storage.foldername(name))[2]
      and owner_id = auth.uid()
  )
);

drop policy if exists "Owners can delete project images"
on storage.objects;
create policy "Owners can delete project images"
on storage.objects for delete to authenticated
using (
  bucket_id = 'project-images'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (
    select 1
    from public.project_submissions
    where id::text = (storage.foldername(name))[2]
      and owner_id = auth.uid()
  )
);
