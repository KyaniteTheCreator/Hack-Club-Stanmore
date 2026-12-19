-- Obsolete email subscription and invitation workflows.
drop policy if exists "public insert subscription" on public.email_subscriptions;
revoke all on public.email_subscriptions from anon, authenticated;
drop table if exists public.email_subscriptions;

-- Public project submission and member profile accounts are not part of the
-- approved public model. This migration does not execute cleanup.
-- Run the guarded function only after the owner has confirmed exact scope.
create or replace function public.cleanup_legacy_member_data(p_confirmation text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_applications integer;
  v_submissions integer;
  v_member_profiles integer;
begin
  if p_confirmation <> 'DELETE PRIVATE MEMBER DATA' or not public.is_owner() then
    raise exception 'Owner confirmation is required.';
  end if;

  select count(*) into v_applications from public.joining_applications;
  select count(*) into v_submissions
  from public.project_submissions ps
  where not exists (
    select 1 from public.published_projects pp where pp.submission_id = ps.id
  );
  select count(*) into v_member_profiles
  from public.profiles where role = 'member';

  delete from public.application_notes
  where application_id in (select id from public.joining_applications);
  delete from public.joining_applications;
  delete from public.project_submissions ps
  where not exists (
    select 1 from public.published_projects pp where pp.submission_id = ps.id
  );
  delete from public.profiles
  where role = 'member';

  insert into public.audit_logs(actor_id, action, affected_table, changes)
  values (
    auth.uid(),
    'cleanup_legacy_member_data',
    'member data',
    jsonb_build_object(
      'applications_deleted', v_applications,
      'project_submissions_deleted', v_submissions,
      'member_profiles_deleted', v_member_profiles
    )
  );

  return jsonb_build_object(
    'applications_deleted', v_applications,
    'project_submissions_deleted', v_submissions,
    'member_profiles_deleted', v_member_profiles
  );
end;
$$;

revoke all on function public.cleanup_legacy_member_data(text) from public, anon;
grant execute on function public.cleanup_legacy_member_data(text) to authenticated;
