# Slackers

Small tasks-in-groups app for a circle of friends. Expo **dev client** app;
config and conventions mirror the `exent` project (but on a newer SDK).

Auth + data are handled by **Supabase** (see `supabase/README.md`).

## Stack

- Expo SDK 57 / React Native 0.86 / React 19 (New Architecture)
- Plain JS (no TypeScript), no semicolons, single quotes, `printWidth: 80`
- Absolute imports from `src/` (`import x from 'lib/foo'`) via `jsconfig.json` `baseUrl`
- Navigation: `@react-navigation/native` + native-stack + bottom-tabs
- Backend: `@supabase/supabase-js` (auth + Postgres + RLS)
- Data: `@tanstack/react-query` with AsyncStorage persistence
- State: `zustand`, `immer`
- Styling: `react-native-unistyles` v3 (themes in `src/configs/theme/theme.js`)
- Forms: `react-hook-form`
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
pnpm expo prebuild        # generates native ios/ and android/ projects
pnpm android              # or: pnpm ios  — builds & installs the dev client
pnpm start                # Metro, for subsequent runs
```

## Notes / deviations from exent

- `.npmrc` sets `node-linker=hoisted` so a fresh `pnpm install` links native
  modules correctly.
- `babel.config.js` includes `react-native-unistyles/plugin` (the official v3
  setup); exent omits it. The Reanimated/Worklets plugin is auto-added by
  `babel-preset-expo` (SDK 57), so it is not listed manually.
- No Sentry / Firebase / react-native-maps / dynamic app icon — add if needed.
- Replace `com.slackers.app`, the EAS `projectId`, and app icons/splash assets
  before shipping.
