# Deployment

## GitHub Pages frontend

The public site is a Vite React static application. GitHub Pages has no application server or database runtime. Deploy it with the included workflow and configure Supabase as external services.

1. Create a Supabase project.
2. Run `supabase/migrations/202612150001_initial.sql` in the Supabase SQL Editor.
3. Run `supabase/migrations/202612160001_rls_grants.sql` in the SQL Editor to grant the app the table privileges required by its row-level security policies.
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as GitHub Actions secrets.
5. Enable GitHub Pages with `GitHub Actions` as the source.
6. Push to `main`; the workflow builds, tests, copies `index.html` to `404.html`, and deploys `dist`.

Never add the Supabase service-role key or database password to repository variables or frontend code.

## Supabase configuration

- Authentication: enable Email/Password.
- Admin login: create an Auth user in **Authentication → Users**, then promote its automatically created profile:
  ```sql
  update public.profiles
  set role = 'administrator', disabled = false
  where id = (select id from auth.users where email = 'admin@example.com');
  ```
- Storage: create private or public buckets only after defining upload policies.
- URL redirects: add the GitHub Pages origin and custom domain to Supabase Auth redirect URLs.
- Other staff profiles can use the `editor` role.
- Cron: configure Hackatime synchronisation outside the browser using a scheduled Edge Function.
- Email: configure Supabase SMTP or an Edge Function integration with a provider.

## Database operations

For a fresh project managed with the Supabase CLI, apply both migration files with:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

If you created the schema by running SQL in the dashboard, run any new migration SQL there too. Do not run `supabase db push` until the manually applied migrations are recorded in the CLI migration history.

Database backup scheduling is project-dependent; enable point-in-time recovery or daily backups in Supabase for production.

## Required unconfigured integrations

The UI does not invent live analytics. Hackatime leaderboard synchronisation, SMTP notifications, media uploads, and schedule administration remain configuration-dependent until their Supabase credentials and operations are deployed.
