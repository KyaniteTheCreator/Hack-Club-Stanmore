# Deployment guide

## GitHub Pages frontend

The public site is a Vite React static application. GitHub Pages has no application server or database runtime. Deploy it with the included workflow and configure Supabase as external services.

1. Create a Supabase project.
2. Run `supabase/migrations/202612150001_initial.sql` in the Supabase SQL Editor.
3. Run `supabase/migrations/202612160001_rls_grants.sql` in the SQL Editor to grant the app the table privileges required by its row-level security policies.
4. Run `supabase/migrations/202612160002_project_images_storage.sql` to create the public project image bucket and staff upload policies.
5. Run `supabase/migrations/202612160003_joining_application_role.sql` to enable club role assignment on applications.
6. Run `supabase/migrations/202612160004_member_portal.sql` to enable member accounts and project ownership.
7. Run `supabase/migrations/202612160005_member_resources_admin.sql` to let staff manage member resource links.
8. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as GitHub Actions secrets.
9. Enable GitHub Pages with `GitHub Actions` as the source.
10. Push to `main`; the workflow builds, tests, copies `index.html` to `404.html`, and deploys `dist`.

Never add the Supabase service-role key or database password to repository variables or frontend code.

## Supabase configuration

- Authentication: enable Email/Password and require email confirmation.
- Admin login: create an Auth user in **Authentication → Users**, then promote its automatically created profile:
  ```sql
  update public.profiles
  set role = 'administrator', disabled = false
  where id = (select id from auth.users where email = 'admin@example.com');
  ```
- Storage: the project image migration creates a public `project-images` bucket. Public users can read those images; only authenticated editors can upload, update, or delete them.
- Member accounts: visitors can create an account at `/account`. Existing applications are visible when the account uses the same confirmed email address; older projects need an administrator to link an owner in the Projects editor.
- URL redirects: add the full GitHub Pages site URL (including `/Hack-Club-Stanmore/`) and any custom domain to Supabase Auth redirect URLs.
- Other staff profiles can use the `editor` role. Editors can review applications/projects and manage schedules; administrator-only tabs remain restricted.
- Hackatime leaderboard sync is not currently configured; see the Hackatime section below.
- Invitations: configure a custom SMTP provider in Supabase Auth so invited users can receive account emails.
- Edge Function errors: deploy `manage-users` and `send-review-notification` to the same Supabase project used by the site. If the dashboard says it cannot reach a function, verify the project's URL/key, deployment, and function logs before retrying.
- Decision email notifications: create a Resend account, verify a sender domain, and create an API key. Keep it private and configure it as an Edge Function secret:
  ```bash
  supabase secrets set RESEND_API_KEY=re_your_key EMAIL_FROM="Hack Club Stanmore <notifications@yourdomain.example>" SITE_URL="https://kyanitethecreator.github.io/Hack-Club-Stanmore"
  ```
  Deploy the two server-side functions:
  ```bash
  supabase functions deploy manage-users
  supabase functions deploy send-review-notification
  ```
  Approval/rejection emails are sent by the review function. If email delivery fails, the dashboard reports the failure and offers a resend action. Never put the Resend key or Supabase service-role key in the frontend or GitHub Pages build.

## Fix the current Supabase errors

- **`column joining_applications.club_role does not exist`**: open Supabase **SQL Editor**, run `supabase/migrations/202612160003_joining_application_role.sql`, then refresh the admin page. It safely adds the missing column.
- **`Could not reach the manage-users Edge Function`**: from the repository root, sign in and link the Supabase CLI to the *same project* as `VITE_SUPABASE_URL`, then deploy:
  ```bash
  supabase login
  supabase link --project-ref YOUR_PROJECT_REF
  supabase functions deploy manage-users
  ```
  For review emails, deploy `send-review-notification` too and set the Resend secrets above. Never put a service-role key in `.env.local` variables prefixed with `VITE_`.
- If the app still cannot reach the function, check **Supabase → Edge Functions → Logs** and confirm `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` point to the linked project. The app now displays database and function response details instead of hiding them.

## Hackatime setup

To track coding time in VS Code:

1. Create/sign into your account at [Hackatime](https://hackatime.hackclub.com).
2. Run the official [Hackatime setup page](https://hackatime.hackclub.com/setup) for this computer.
3. Restart VS Code and install **Hackatime Time Tracker** from Extensions. Do not install the similarly named unofficial “Hackatime” extension.
4. Code for a few minutes, then confirm activity appears on your Hackatime dashboard.

See the official [VS Code guide](https://hackatime.hackclub.com/docs/editors/vs-code) for troubleshooting. This configures personal tracking only; the site's leaderboard is still admin-published and does not automatically sync Hackatime accounts. Connecting member stats requires a separate server-side integration and each member's consent; never put Hackatime API keys in frontend code.

## Database operations

If the initial schema is already installed, do not run it again. Apply each later migration once, including `202612160005_member_resources_admin.sql`.

For a fresh project managed with the Supabase CLI, apply the migrations with:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

If you created the schema by running SQL in the dashboard, run any new migration SQL there too. Do not run `supabase db push` until the manually applied migrations are recorded in the CLI migration history.

Database backup scheduling is project-dependent; enable point-in-time recovery or daily backups in Supabase for production.

## Required unconfigured integrations

The UI does not invent live analytics. Hackatime leaderboard synchronisation still requires a separate integration.
