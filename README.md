# Hack Club Stanmore

Official website for Hack Club Stanmore, a student-led creative coding community at Avanti House Secondary School.

## Technology

- React and TypeScript
- Vite
- React Router
- Supabase authentication, database, storage and Edge Functions
- GitHub Pages

## Development

Install dependencies and start the local development server:

```bash
npm install
npm run dev
```

Create a local `.env.local` from `.env.example` and provide the public Supabase project values:

```bash
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_BASE_PATH=/
```

Do not place a Supabase service-role key or other secret in frontend environment variables.

## Validation

```bash
npm run build
npm test
```

The build also performs the TypeScript project checks.

## Supabase

Database migrations are stored in `supabase/migrations/`. Apply migrations through the Supabase project workflow and review each migration before applying it.

The legacy-data cleanup migration is intentionally guarded and must not be executed until the owner confirms the exact records to remove.

## Deployment

GitHub Actions builds and deploys the site to GitHub Pages from `main`. Production Supabase values are provided by repository secrets.