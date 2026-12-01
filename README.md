# OUAGcodes (ouag.codes)

Automated interactive portfolio + technical resume generator for developers & freelancers —
**completely free** (no Stripe, no Pro tier: all themes, custom domains and PDF export unlocked).
Sign in with **GitHub** or **GitLab**, import repos / contribution graph / language stats, publish a
customizable portfolio at **`ouag.codes/name`** (wildcard `name.ouag.codes` also works), and get
listed in the **public directory** where anyone can browse developers, their projects and repos.

## Stack
Next.js 15 (App Router) · TypeScript · Tailwind CSS · shadcn-style UI (radix Slot, cva) · Lucide ·
Framer Motion · Supabase (PostgreSQL + RLS + Auth) · Upstash Redis · Stripe · pdfkit

## Local test (no external services required)
```bash
npm install
cp .env.example .env.local        # optional; app boots without real keys
npm run dev                       # http://localhost:3000
```
- Landing: `http://localhost:3000`
- Portfolio by path: `http://localhost:3000/octocat` → `/site/octocat` (404 until published)
- Creator Studio: `http://localhost:3000/dashboard` (redirects to `/` when not signed in)
- Wildcard tenant: `http://ghost.localhost:3000` (→ `/site/ghost`, 404 until published)
- `npm run typecheck` · `npm run build`

## Full local (with Supabase)
```bash
npx supabase start                # requires Docker
npx supabase db push              # applies supabase/migrations/0001_init.sql
# set NEXT_PUBLIC_SUPABASE_* + SUPABASE_SERVICE_ROLE_KEY in .env.local
# configure Supabase Auth -> GitHub + GitLab providers; callback: <APP_URL>/auth/callback
#   GitHub scopes: read:user public_repo   GitLab scopes: read_user read_api read_repository
```

## Billing
None — OUAGcodes is completely free. Stripe integration was removed; every feature
(themes, custom domains, PDF export, unlimited sync) is available to all accounts.

## Directory
`GET /directory` renders every published portfolio (avatar, headline, stats, top languages,
top repos) with instant client-side search + language filter. Data: `lib/directory.ts`,
grid: `components/directory/directory-grid.tsx`, ISR hourly.

## Sync + cache
`POST /api/sync` (authed) · `GET /api/cron/sync` with `Authorization: Bearer $CRON_SECRET`
(see `vercel.json`, daily 03:00). Provider data cached in **Upstash Redis 1–6h** + PostgreSQL.
Provider tokens stored **AES-256-GCM-encrypted** (`OAUTH_TOKEN_ENCRYPTION_KEY`, 32-byte hex).
