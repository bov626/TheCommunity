# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Development (runs both server + Vite via proxy)
npm run dev          # Express server on :3000, Vite dev server on :5000
npm run dev:client   # Vite only on :5000 (proxies /api to :3000)

# Build & production
npm run build        # Bundles server (esbuild) + client (Vite) → dist/
npm start            # Run production build

# Type checking
npm run check        # tsc

# Database migrations
npm run db:push      # Push Drizzle schema to Supabase (requires DATABASE_URL)
```

## Architecture Overview

**Jumpseat Hub** is a done-for-you (DFY) job placement product. Clients pay for a fully managed service where Jumpseat handles their entire job search: finding the right jobs, tailoring applications, submitting them, tracking interviews, and managing the process through to placement. Appliers are the team members doing that work through this dashboard. Admins run operations.

The product is built on top of the **Feed API** (separate service/repo), which provides the high-quality job feeds that make the service work. Jumpseat Hub adds the human-in-the-loop review layer, client management, payroll, and everything that happens from application onwards.

### Monorepo Structure

```
client/          React frontend (Vite root)
server/          Express backend (Node/TSX)
shared/          Types + Zod schemas shared by both
dist/            Build output (server CJS + client assets)
```

The `Reviewer-Hub/` directory is an older snapshot of the project — **work from the root directory (if ever, we expect to deprecate this soon)**.

### Frontend (`client/src/`)

- **Router**: Wouter (not React Router). Routes defined in [client/src/App.tsx](client/src/App.tsx).
- **Auth guard**: `AuthGuard` in App.tsx wraps all routes. Trainees in "training" status are blocked.
- **User roles**: Admin, Applier, Client — resolved at runtime by `UserProvider` in [client/src/lib/userContext.tsx](client/src/lib/userContext.tsx) by matching the logged-in email against Supabase tables. Admin emails are hardcoded: `admin@jumpseat.com`, `admin@jumpseathub.com`.
- **API calls**: Always use `apiFetch()` from [client/src/lib/api.ts](client/src/lib/api.ts) — it attaches the Supabase Bearer token automatically. Note: the typed wrapper functions in `api.ts` (e.g. `fetchApplications`, `fetchClients`) are not always kept in sync with backend changes — treat them as potentially stale. `apiFetch()` itself is always correct and is the source of truth for authenticated requests. A proper external API may be added in future.
- **Server state**: TanStack React Query. Query client in [client/src/lib/queryClient.ts](client/src/lib/queryClient.ts).
- **UI components**: shadcn/ui (New York style) in `client/src/components/ui/`. Lucide icons, Framer Motion for animations.
- **Path aliases**: `@/` → `client/src/`, `@shared/` → `shared/`

### Backend (`server/`)

- **Entry**: [server/index.ts](server/index.ts) — sets up Express, registers routes, serves Vite in dev or static in prod.
- **Routes**: All registered in [server/routes.ts](server/routes.ts). All `/api/*` routes require `isSupabaseAuthenticated` middleware from [server/supabaseAuth.ts](server/supabaseAuth.ts).
- **Storage layer**: [server/storage.ts](server/storage.ts) defines `IStorage` interface; all DB ops go through `storage` which calls Supabase directly.
- **Supabase client**: [server/supabase.ts](server/supabase.ts) uses the service role key (bypasses RLS).
- **Feed API**: [server/FeedAPI/](server/FeedAPI/) (`pgREST.ts` + `models.ts`) — typed PostgREST client for the Feed API service. Job queues, application status, and flags go through this. Legacy flat wrapper at [server/feedApi.ts](server/feedApi.ts) (being phased out in favour of `server/FeedAPI/`).
- **DEPRECATED — do not use**: [server/jobFeedSync.ts](server/jobFeedSync.ts) — old job-queue sync script (syncJobsForClient, syncJobsForAllClients, markJobAppliedInFeed). No longer in active use; kept for reference only. Do not add new call sites or extend this file.
- **WebSocket presence**: [server/presence.ts](server/presence.ts) — tracks applier online/idle/offline status in real time.
- **Email**: [server/gmail.ts](server/gmail.ts) — sends via nodemailer, sender is Wilson Wye at Jumpseat.
- **Payroll**: [server/leaderboard.ts](server/leaderboard.ts) and [server/wise.ts](server/wise.ts) handle earnings, leaderboard, and Wise payment sync.

### Shared (`shared/`)

- [shared/schema.ts](shared/schema.ts) — all TypeScript interfaces and Zod schemas. The source of truth for data shapes. Does **not** use Drizzle table definitions (Drizzle is only used for `db:push` migrations; actual queries use the Supabase JS client).

### Naming: Jumpseat Hub vs Feed API

This repo is **Jumpseat Hub** — a product built on top of the Feed API service.

- **Jumpseat Hub DB** — the Supabase PostgreSQL database owned by this app. Stores Hub-specific data: clients, appliers, applications, earnings, interviews, trainees, payroll, etc.
- **Feed API** — a separate, general-purpose job-feed service (lives in its own repo). Jumpseat Hub is one product built on top of it. The Feed API owns everything *before* an application is submitted: it scrapes raw job data at scale, runs AI filtering pipelines to surface only the most relevant jobs per client, performs per-job resume optimization, and delivers a ready-to-apply queue to each applier. At its core it is a platform for serving job feeds — the sophistication of those feeds may vary across use cases, but the domain boundary is clear: Feed API serves jobs, Jumpseat Hub acts on them.

Never refer to these as "local DB vs cofounder's system" or "Supabase vs Feed API". The correct framing is always **Jumpseat Hub** vs **Feed API**.

### Key External Integrations

| Service | Purpose | Env vars |
|---|---|---|
| Supabase | Jumpseat Hub DB + Auth | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| PostgreSQL (Supabase) | Drizzle migrations | `DATABASE_URL` |
| Feed API (PostgREST) | Job queue, apply/flag | configured in `server/FeedAPI/pgREST.ts` |
| Apify | Scrape job URLs (Indeed) | `APIFY_API_TOKEN` |
| Google APIs | Gmail/Calendar | `GOOGLE_*` env vars |
| Wise | Payroll transfers | `WISE_*` env vars |
| ClientGPT | AI chat per client | `CLIENTGPT_API_URL`, `CLIENTGPT_API_KEY` |
| External API | Other products consuming Hub data | `EXTERNAL_API_KEY` |

### Auth Flow

1. Login page calls `supabase.auth.signInWithPassword()` → Supabase JWT stored in localStorage.
2. `apiFetch()` reads session and sends `Authorization: Bearer <token>` on every API call.
3. `isSupabaseAuthenticated` middleware on the server verifies the JWT with Supabase.
4. `UserProvider` resolves role (Admin/Applier/Client/Trainee) by email lookup against the Hub DB.

### Data Flow: Applier Queue

Jobs come from the Feed API, not the Hub DB. When an applier marks a job applied, the Feed API records the status at the feed level **and** `submitFeedApplication()` writes a record to the Hub DB `applications` table for Jumpseat-specific tracking (QA, earnings, interviews, etc.).
