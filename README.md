# Jumpseat Community Hub

Individual job-search community platform. **Separate Supabase project and database** from Reviewer Hub — no shared data with client/applier records.

## Phase 1 (current)

- Member login (email + password; magic link button UI placeholder for later)
- Dashboard: daily goal (10), weekly apps, top 3 leaderboard (no pay, no queue)
- Job Criteria, Documents, Interviews (self-serve prep docs), Applications (Applying + All tabs)
- Community-wide leaderboard (First name + last initial), Sunday 10PM ET week reset

## Phase 2 (later)

- Pay → magic link onboarding
- CRM questionnaire integration
- Post-scheduling product tour
- Review queue (community roadmap vote)
- Resume writer role

## UI preview (no Supabase yet)

If you have **not** created a Supabase project, the app still runs:

- Leave `SUPABASE_URL` and related secrets **unset** on Replit (or locally).
- The server auto-enables **UI preview mode** with mock data.
- You land straight in the app as a demo member (`Alex Rivera`) — no login, no crash.
- A yellow banner at the top reminds you it is preview-only.

When you are happy with the UI, create Supabase and add secrets; preview mode turns off automatically.

To force preview even with secrets set: `UI_PREVIEW_MODE=true`

## Setup (real backend)

1. Create a **new** Supabase project.
2. Run `supabase/schema.sql` in the SQL editor.
3. Create auth users manually (Admin creates accounts — no self-signup in Phase 1).
4. Insert a matching `members` row for each user (`id` = `auth.users.id`):

```sql
INSERT INTO members (id, email, first_name, last_name)
VALUES ('auth-user-uuid', 'member@example.com', 'Jane', 'Doe');
```

5. Copy `.env.example` → `.env` and fill in keys.
6. Install and run:

```bash
npm install
npm run dev:local
```

App: **http://localhost:5173**

> **macOS:** Port 5000 is often taken by **AirPlay Receiver** (System Settings → General → AirDrop & Handoff → turn off “AirPlay Receiver”). Use `dev:local` (port 5173) instead of fighting port 5000. Replit still uses port 5000 via `PORT` in `.replit`.

## Creating members

Use Supabase Dashboard → Authentication → Add user, then insert the `members` row with the same UUID. Password login works immediately; magic link comes in Phase 2.
