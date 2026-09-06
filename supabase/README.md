# Supabase setup

Slackers uses Supabase for auth (email + password) and data (Postgres + RLS).
There is **no sign-up flow** — you create the accounts by hand.

## 1. Create the project

1. <https://supabase.com/dashboard> → **New project**.
2. When it's ready, open **Settings → API** and copy:
   - **Project URL** → `EXPO_PUBLIC_SUPABASE_URL`
   - **anon / public** key → `EXPO_PUBLIC_SUPABASE_ANON_KEY`
3. Put both in `.env.local` (see `.env.example`), then restart Metro:
   `pnpm start -c`.

## 2. Run the schema

**SQL Editor** → paste all of [`schema.sql`](./schema.sql) → **Run**.
It's idempotent, so re-running after a change is fine.

This creates `groups`, `group_members`, `tasks`, the RLS policies, and two
triggers (group creator is auto-added as a member; `tasks.updated_at` bumps on
write).

## 3. Turn off sign-ups & email confirmation

**Authentication → Providers → Email**:

- **Enable Email provider**: on
- **Confirm email**: off (friends-only, you create the users)
- **Allow new users to sign up**: off

## 4. Add your friends

**Authentication → Users → Add user → Create new user**. Set an email + a
password and tick *Auto Confirm User*. Share the password with them; they change
nothing on first login.

Membership is keyed by **email**, so you can add someone to a group before their
account exists — the group simply appears for them the first time they log in.

## Data model

| table | columns |
|---|---|
| `groups` | `id`, `name`, `created_by`, `created_at` |
| `group_members` | `id`, `group_id`, `email`, `added_by`, `created_at` — unique on `(group_id, email)` |
| `tasks` | `id`, `group_id`, `title`, `notes`, `done`, `assigned_to` (email), `created_by`, `created_at`, `updated_at` |

### Who can do what (enforced by RLS)

- **See a group + its tasks/members** — anyone whose email is in
  `group_members` for that group.
- **Add / remove members**, **create / edit / complete / delete tasks** — any
  member.
- **Rename or delete the group** — only `created_by`.
