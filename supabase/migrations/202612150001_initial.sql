create extension if not exists "pgcrypto";

create type public.application_status as enum ('pending','reviewing','accepted','rejected');
create type public.publication_status as enum ('draft','pending_approval','published','rejected','archived');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  real_name text,
  username text unique,
  avatar_url text,
  role text not null default 'member',
  disabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null,
  biography text,
  photo_url text,
  display_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.schedules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  academic_year text,
  starts_on date,
  ends_on date,
  status public.publication_status not null default 'draft',
  owner_id uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.schedule_entries (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.schedules(id) on delete cascade,
  title text not null,
  description text,
  event_date date not null,
  start_time time,
  end_time time,
  image_url text,
  status text not null default 'upcoming' check (status in ('upcoming','completed')),
  sort_order integer not null default 0,
  recurrence_rule text,
  created_at timestamptz not null default now()
);

create table public.published_schedule_versions (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.schedules(id) on delete cascade,
  version_number integer not null,
  snapshot jsonb not null,
  changes text,
  published_by uuid references auth.users(id),
  published_at timestamptz not null default now(),
  unique(schedule_id, version_number)
);

create table public.project_submissions (
  id uuid primary key default gen_random_uuid(),
  project_name text not null,
  creator_name text not null,
  description text not null,
  cover_image_url text,
  additional_images jsonb not null default '[]',
  video_urls jsonb not null default '[]',
  technologies text,
  github_url text,
  live_url text,
  creator_profile jsonb not null default '{}',
  review_status text not null default 'pending' check (review_status in ('pending','approved','rejected','archived')),
  reviewer_notes text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);

create table public.published_projects (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid unique references public.project_submissions(id),
  title text not null,
  creator_name text not null,
  description text not null,
  cover_image_url text,
  additional_images jsonb not null default '[]',
  video_urls jsonb not null default '[]',
  technologies text,
  github_url text,
  live_url text,
  is_featured boolean not null default false,
  like_count integer not null default 0,
  published_at timestamptz not null default now()
);

create table public.project_likes (
  project_id uuid not null references public.published_projects(id) on delete cascade,
  visitor_key text not null,
  created_at timestamptz not null default now(),
  primary key(project_id, visitor_key)
);

create table public.joining_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_name text not null,
  email text not null,
  year_group text not null,
  interests text,
  previous_experience text,
  motivation text,
  status public.application_status not null default 'pending',
  tracking_token text not null unique default encode(gen_random_bytes(24),'hex'),
  submitted_at timestamptz not null default now()
);

create table public.application_notes (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.joining_applications(id) on delete cascade,
  author_id uuid references auth.users(id),
  note text not null,
  created_at timestamptz not null default now()
);

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  url text,
  audience text not null default 'members',
  is_published boolean not null default false,
  sort_order integer not null default 0
);

create table public.sponsors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  logo_url text,
  website_url text,
  is_published boolean not null default false,
  display_order integer not null default 0
);

create table public.homepage_content (
  id text primary key,
  content jsonb not null default '{}',
  status public.publication_status not null default 'draft',
  updated_at timestamptz not null default now()
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null,
  alt_text text,
  mime_type text,
  size_bytes integer,
  uploaded_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid references auth.users(id),
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id),
  action text not null,
  affected_table text,
  affected_id text,
  changes jsonb,
  created_at timestamptz not null default now()
);

create table public.email_subscriptions (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  is_confirmed boolean not null default false,
  confirmation_token text not null default encode(gen_random_bytes(24),'hex'),
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create index on public.schedules(status); create index on public.schedule_entries(schedule_id, event_date);
create index on public.project_submissions(review_status); create index on public.joining_applications(status);
create index on public.joining_applications(tracking_token); create index on public.audit_logs(created_at desc);

alter table public.profiles enable row level security;
alter table public.team_members enable row level security;
alter table public.schedules enable row level security;
alter table public.schedule_entries enable row level security;
alter table public.published_schedule_versions enable row level security;
alter table public.project_submissions enable row level security;
alter table public.published_projects enable row level security;
alter table public.project_likes enable row level security;
alter table public.joining_applications enable row level security;
alter table public.application_notes enable row level security;
alter table public.resources enable row level security;
alter table public.sponsors enable row level security;
alter table public.homepage_content enable row level security;
alter table public.media_assets enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.email_subscriptions enable row level security;
alter table public.contact_messages enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'administrator' and disabled = false);
$$;

create or replace function public.is_editor()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('administrator','editor') and disabled = false);
$$;

create policy "public team members" on public.team_members for select using (is_published);
create policy "public schedules" on public.schedules for select using (status = 'published');
create policy "public entries" on public.schedule_entries for select using (exists (select 1 from public.schedules s where s.id = schedule_id and s.status = 'published'));
create policy "public projects" on public.published_projects for select using (true);
create policy "public homepage" on public.homepage_content for select using (status = 'published');
create policy "public resources" on public.resources for select using (is_published);
create policy "public sponsors" on public.sponsors for select using (is_published);
create policy "public insert project submission" on public.project_submissions for insert with check (true);
create policy "public insert application" on public.joining_applications for insert with check (true);
create policy "public insert contact" on public.contact_messages for insert with check (true);
create policy "public insert subscription" on public.email_subscriptions for insert with check (true);
create policy "public insert like" on public.project_likes for insert with check (true);
create policy "staff read profiles" on public.profiles for select to authenticated using (id = auth.uid() or is_admin());

create policy "staff read schedules" on public.schedules for select to authenticated using (is_editor());
create policy "staff create schedules" on public.schedules for insert to authenticated with check (is_editor() and status != 'published');
create policy "staff update schedules" on public.schedules for update to authenticated using (is_editor()) with check (is_admin() or status != 'published');
create policy "staff entries" on public.schedule_entries for all to authenticated using (is_editor()) with check (is_editor());
create policy "staff projects" on public.project_submissions for all to authenticated using (is_editor()) with check (is_editor());
create policy "staff published projects" on public.published_projects for all to authenticated using (is_editor()) with check (is_editor());
create policy "staff applications" on public.joining_applications for all to authenticated using (is_editor()) with check (is_editor());
create policy "admin notes" on public.application_notes for all to authenticated using (is_admin()) with check (is_admin());
create policy "admin content" on public.homepage_content for all to authenticated using (is_admin()) with check (is_admin());
create policy "admin media" on public.media_assets for all to authenticated using (is_admin()) with check (is_admin());
create policy "admin audit" on public.audit_logs for select to authenticated using (is_admin());
create policy "recipient notifications" on public.notifications for select to authenticated using (recipient_id = auth.uid());

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, real_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), 'member');
  return new;
end; $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();
