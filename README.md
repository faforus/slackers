# Slackers

Small tasks-in-groups app for a circle of friends. Expo **dev client** app;
config and conventions mirror the `exent` project (but on a newer SDK).

Auth + data are handled by **Supabase** (see `supabase/README.md`).

## Stack

- Expo SDK 57 / React Native 0.86 / React 19 (New Architecture)
- Plain JS (no TypeScript), no semicolons, single quotes, `printWidth: 80`
- Absolute imports from `src/` (`import x from 'lib/foo'`) — `jsconfig.json`
  `baseUrl` for editors, `metro.config.js` `resolver.nodeModulesPaths` for the bundler
- Navigation: `@react-navigation/native` + native-stack
- Backend: `@supabase/supabase-js` (auth + Postgres + RLS + RPCs + an Edge Function)
- Data: `@tanstack/react-query` with AsyncStorage persistence
- State: `zustand`
- Styling: `react-native-unistyles` v3 (themes in `src/configs/theme/theme.js`)
- Forms: `react-hook-form`
- Push: `expo-notifications` + `expo-device` (token stored in `push_tokens`)
- Dates: `date-fns`, `@react-native-community/datetimepicker`
- i18n: `i18next` (`en`, `pl`) in `src/locales`
- Media: `expo-camera`, `expo-image`, `expo-image-picker`,
  `expo-image-manipulator`
- UI: `expo-linear-gradient`, `react-native-svg`, `@expo/vector-icons`,
  `react-native-select-dropdown`, `react-native-wheel-color-picker`,
  `react-native-pager-view`, `react-native-root-siblings`,
  `react-native-keyboard-controller`, `react-native-gesture-handler`,
  `react-native-reanimated`
- System: `expo-notifications`, `expo-splash-screen`, `expo-status-bar`,
  `expo-system-ui`, `expo-navigation-bar`

## Getting started

```bash
pnpm install
cp .env.example .env.local        # then fill in the Supabase URL + anon key
pnpm expo prebuild               # generates native ios/ and android/ projects
pnpm android                     # or: pnpm ios — builds & installs the dev client
pnpm start                       # Metro, for subsequent runs (add -c to clear cache)
```

Set up the backend first — see [`supabase/README.md`](./supabase/README.md):
create the project, run `supabase/schema.sql`, disable sign-ups, and add the
friends as users by hand.

## App structure

- `src/lib/supabase.js` — the client (AsyncStorage session, auto-refresh)
- `src/lib/notifications.js` — foreground handler + `registerPushToken` /
  `usePushRegistration` (writes `push_tokens` after login)
- `src/api/auth.js` — `zustand` store: `status` / `user`, `signIn` / `signOut`
- `src/api/{groups,members,tasks}.js` — react-query hooks over the client;
  member add is the `add_member_by_email` RPC, task complete / send-back are the
  `complete_task` / `undermine_task` RPCs
- `src/views/Screens.js` — auth gate: `Login` when signed out, otherwise
  `Dashboard → Group → GroupMembers` + `CreateGroup` / `TaskDetail` modals
- `src/components/` — small shared kit (`Screen`, `AppBar`, `Button`,
  `TextField`, `FormField`, `Text`, `EmptyState`, `Loading`)

### Task model

Tasks carry `priority` (1–3), `status` (`pending` / `completed` /
`undermined`), a deadline (`none` / `single` / `repeating` with a
`repeat_rule`), and an optional `reminder_lead_minutes`. Completing a repeating
task rolls its deadline forward and logs the cycle in `task_completion_log`;
the creator can send a completion back with a reason. Each transition enqueues
a `notifications` row (assigned / completed / resubmitted / sent-back /
reminder) — delivered by the `send-push` Edge Function once you enable it.

## Notes / deviations from exent

- `.npmrc` sets `node-linker=hoisted` so a fresh `pnpm install` links native
  modules correctly.
- `babel.config.js` includes `react-native-unistyles/plugin` (the official v3
  setup); exent omits it. The Reanimated/Worklets plugin is auto-added by
  `babel-preset-expo` (SDK 57), so it is not listed manually.
- No Sentry / Firebase / react-native-maps / dynamic app icon — add if needed.
- Replace `com.slackers.app`, the EAS `projectId`, and app icons/splash assets
  before shipping.
