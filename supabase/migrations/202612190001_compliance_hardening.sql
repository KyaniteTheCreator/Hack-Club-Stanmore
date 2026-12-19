create extension if not exists pgcrypto;

alter table public.profiles
  add column if not exists owner_locked boolean not null default false;

create or replace function public.is_administrator()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('administrator','owner')
      and disabled = false
  );
$$;

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'owner' and disabled = false
  );
$$;

create or replace function public.is_editor()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('owner','administrator','editor')
      and disabled = false
  );
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_administrator();
$$;

alter table public.resources
  add column if not exists category text,
  add column if not exists icon text,
  add column if not exists destination_url text,
  add column if not exists document_url text,
  add column if not exists visibility text not null default 'members';

alter table public.contact_messages
  add column if not exists category text not null default 'General enquiry',
  add column if not exists status text not null default 'Unread',
  add column if not exists private_note text,
  add column if not exists updated_at timestamptz not null default now();

alter table public.team_members
  add column if not exists social_links jsonb not null default '{}',
  add column if not exists updated_at timestamptz not null default now();

alter table public.schedule_entries
  add column if not exists slug text,
  add column if not exists publication_status text not null default 'draft',
  add column if not exists published_at timestamptz,
  add column if not exists archived_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  image_url text,
  category text not null default 'Club',
  is_pinned boolean not null default false,
  status text not null default 'draft',
  visibility text not null default 'public',
  publish_at timestamptz,
  expires_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.announcements enable row level security;

create table if not exists public.member_access (
  id integer primary key default 1,
  code_hash text not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id),
  constraint single_member_access check (id = 1)
);
alter table public.member_access enable row level security;

create table if not exists public.member_hub_sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.member_hub_sessions enable row level security;

create table if not exists public.member_access_attempts (
  id uuid primary key default gen_random_uuid(),
  attempt_key text not null,
  attempted_at timestamptz not null default now()
);
create index if not exists member_access_attempts_key_time_idx
  on public.member_access_attempts(attempt_key, attempted_at desc);
alter table public.member_access_attempts enable row level security;

create table if not exists public.maintenance_settings (
  id text primary key default 'site',
  enabled boolean not null default false,
  message text,
  estimated_return timestamptz,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
alter table public.maintenance_settings enable row level security;

drop policy if exists "public resources" on public.resources;
drop policy if exists "staff manage resources" on public.resources;
create policy "staff manage member resources"
on public.resources for all to authenticated
using (public.is_editor())
with check (public.is_editor());

drop policy if exists "public insert project submission" on public.project_submissions;
drop policy if exists "members create own project submissions" on public.project_submissions;
drop policy if exists "members read own project submissions" on public.project_submissions;
drop policy if exists "members update own project submissions" on public.project_submissions;
drop policy if exists "applicants read own applications" on public.joining_applications;

drop policy if exists "public announcements" on public.announcements;
create policy "public published announcements"
on public.announcements for select to anon, authenticated
using (
  status = 'published'
  and visibility = 'public'
  and (publish_at is null or publish_at <= now())
  and (expires_at is null or expires_at > now())
);
create policy "staff manage announcements"
on public.announcements for all to authenticated
using (public.is_editor())
with check (public.is_editor());

create policy "public read maintenance"
on public.maintenance_settings for select to anon, authenticated using (true);
create policy "owners manage maintenance"
on public.maintenance_settings for all to authenticated
using (public.is_owner())
with check (public.is_owner());

create or replace function public.verify_member_code(p_code text, p_attempt_key text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  v_hash text;
  v_attempt_count integer;
  v_token text;
begin
  if p_code is null or length(p_code) < 8 then
    return jsonb_build_object('ok', false, 'error', 'Invalid access code.');
  end if;

  delete from public.member_access_attempts
  where attempted_at < now() - interval '15 minutes';
  select count(*) into v_attempt_count
  from public.member_access_attempts
  where attempt_key = p_attempt_key
    and attempted_at > now() - interval '15 minutes';
  if v_attempt_count >= 5 then
    return jsonb_build_object('ok', false, 'error', 'Too many attempts. Try again later.');
  end if;
  insert into public.member_access_attempts(attempt_key) values (p_attempt_key);

  select code_hash into v_hash from public.member_access where id = 1;
  if v_hash is null or crypt(p_code, v_hash) <> v_hash then
    return jsonb_build_object('ok', false, 'error', 'Invalid access code.');
  end if;

  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.member_hub_sessions(token_hash, expires_at)
  values (encode(digest(v_token, 'sha256'), 'hex'), now() + interval '30 minutes');
  return jsonb_build_object('ok', true, 'token', v_token);
end;
$$;

create or replace function public.get_member_resources(p_token text)
returns setof public.resources language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (
    select 1 from public.member_hub_sessions
    where token_hash = encode(digest(p_token, 'sha256'), 'hex')
      and expires_at > now()
  ) then
    return;
  end if;
  return query
    select r.*
    from public.resources r
    where r.is_published
      and r.visibility = 'members'
    order by r.sort_order asc;
end;
$$;

revoke all on function public.verify_member_code(text, text) from public, anon;
revoke all on function public.get_member_resources(text) from public, anon;
grant execute on function public.verify_member_code(text, text) to anon, authenticated;
grant execute on function public.get_member_resources(text) to anon, authenticated;

drop policy if exists "Public can read project images" on storage.objects;
