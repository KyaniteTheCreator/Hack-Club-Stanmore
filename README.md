# Hack Club Stanmore

A static-first React and TypeScript website for the Hack Club Stanmore community. The public frontend is designed for GitHub Pages; Supabase provides authentication, database, storage, row-level security, and privileged server operations.

## Development

```bash
npm install
npm run dev
```

In Codespaces, open the Vite server's forwarded port (default `5173`). Do not use Live Server on port `5500`; the app's TypeScript/React entry point must be served through Vite.

The site works in presentation mode without Supabase credentials. Public forms and authentication require the environment variables documented in `.env.example` and the migration in `supabase/migrations`.

```bash
npm test
npm run build
npm run preview
```

## Structure

- `src/App.tsx` - public pages and admin authentication shell
- `src/styles.css` - responsive design system
- `supabase/migrations` - relational schema and RLS policies
- `.github/workflows/deploy.yml` - GitHub Pages deployment
- `DEPLOYMENT.md` - Supabase setup and deployment notes

## Important limitation

GitHub Pages is static hosting. Authentication, database writes, approval workflows, uploads, email, and privileged administration run through Supabase and must be configured as documented in `DEPLOYMENT.md`. The repository does not contain service-role credentials or pretend that external integrations are live without configuration.
