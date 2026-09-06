# Supabase setup

Slackers uses Supabase for auth (email + password), data (Postgres + RLS), and
push delivery (an Edge Function). There is **no sign-up flow** — you create the
accounts by hand.

## 1. Create the project

1. <https://supabase.com/dashboard> → **New project**.
2. **Settings → API** — copy into `.env.local` (see `.env.example`):
   - **Project URL** → `EXPO_PUBLIC_SUPABASE_URL`
   - **anon / publishable** key (`sb_publishable_…` or the legacy `eyJ…` JWT) →
     `EXPO_PUBLIC_SUPABASE_ANON_KEY`
   - The **secret / service_role** key is **not** used by the app — only by the
     `send-push` Edge Function, which gets it automatically.
3. Restart Metro: `pnpm start -c`.

## 2. Run the schema

**SQL Editor** → run [`schema.sql`](./schema.sql). Idempotent.

Creates: `profiles` (client-readable mirror of `auth.users`), `push_tokens`,
`groups`, `group_members` (by `user_id`), `tasks`, `task_completion_log`,
`notifications`; the RLS policies; the lifecycle RPCs
(`add_member_by_email`, `complete_task`, `undermine_task`); and triggers
(profile sync, group-creator membership, `latinized_name` / `updated_at`,
assignment notifications).

## 3. Turn off sign-ups & email confirmation

**Authentication → Providers → Email**: enable the provider, **Confirm email
off**, **Allow new users to sign up off**.

## 4. Add your friends

**Authentication → Users → Add user → Create new user** — email + password,
tick *Auto Confirm User*. The `profiles` row is created automatically.

Membership is by `user_id`, so a friend must have an account before you can add
them to a group. The app's "add by email" calls `add_member_by_email`, which
looks the email up in `profiles`.

## 5. Deadline reminders (optional)

**Database → Extensions**: enable **`pg_cron`**. Then run
[`scheduled.sql`](./scheduled.sql). It schedules `scan_task_reminders()` every
5 min; each task with `reminder_lead_minutes` set gets one `task_reminder`
notification per cycle when its deadline gets close.

## 6. Push delivery (optional, enable when ready)

The app already registers each device's Expo push token into `push_tokens`
after login. To actually send:

1. **Deploy the function**
   ```bash
   supabase functions deploy send-push --no-verify-jwt
   ```
2. **Trigger it** — either or both:
   - **Database → Webhooks → Create**: table `notifications`, event `INSERT`,
     type *Supabase Edge Function*, pick `send-push`. Near-instant pushes.
   - **Cron catch-up** (needs `pg_net`): schedule a `POST` to the function URL
     every minute for reminders / retries. Example:
     ```sql
     create extension if not exists pg_net;
     select cron.schedule('slackers-send-push', '* * * * *', $$
       select net.http_post(
         url     := 'https://<PROJECT-REF>.supabase.co/functions/v1/send-push',
         headers := jsonb_build_object(
           'Content-Type', 'application/json',
           'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true)
         )
       );
     $$);
     ```
3. The function reads unsent `notifications`, sends via the Expo push API,
   stamps `sent_at`, and prunes tokens Expo reports as `DeviceNotRegistered`.

For real push you also need an **EAS project id** in `app.json`
(`extra.eas.projectId`) — run `eas init` or paste it from the EAS dashboard.
Without it the app still runs; it just skips token registration.

## Data model

### Users & groups
| table | key columns |
|---|---|
| `profiles` | `id` (= `auth.users.id`), `email` |
| `push_tokens` | `token` (pk), `user_id`, `platform` — private to the owner |
| `groups` | `id`, `name`, `created_by` |
| `group_members` | `(group_id, user_id)` pk, `added_by` |

### tasks
`id`, `group_id`, `name`, `latinized_name`, `priority` (1–3),
`status` (`pending` / `completed` / `undermined`),
`deadline_type` (`none` / `single` / `repeating`), `current_deadline`,
`repeat_rule` (`daily` / `weekly` / `weekly-tuesday` / `monthly`),
`reminder_lead_minutes`, `assigned_to`, `created_by`, `created_at`,
`updated_at`, `completed_by`, `completion_date`, `undermined_by`,
`undermined_reason`, `undermined_at`.

### task_completion_log
One row per completion event: `task_id`, `completed_by`, `completed_at`,
`cycle_deadline`, `status` (`accepted` / `undermined`), `undermined_*`.

### notifications
`recipient`, `type`, `task_id`, `group_id`, `actor`, `title`, `body`, `data`,
`cycle_deadline`, `created_at`, `sent_at` (push done), `read_at` (in-app).

`type` ∈ `task_assigned`, `task_completed`, `task_resubmitted`,
`task_undermined`, `task_reminder` — created by:

| event | who gets it |
|---|---|
| task created with / reassigned to an assignee | the assignee |
| assignee completes a task | the creator (`task_completed`, or `task_resubmitted` if it had been sent back) |
| creator sends a completion back (`undermine_task`) | whoever completed it |
| deadline approaching (`scan_task_reminders`) | the assignee |

### Who can do what (RLS)

- **See a group + its tasks / members / log** — any `group_members` row for you.
- **Add / remove members**, **create / edit / delete / complete tasks** — any member.
- **Send a completion back** — the task's `created_by` only.
- **Rename / delete the group** — `created_by` only. The owner's membership row
  can't be removed; the owner leaves by deleting the group.
- **`push_tokens`** — each row readable/writable only by its owner (the
  Edge Function reads them with the service role).
