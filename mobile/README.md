# StudyOS — Native Android Student App

Standalone **React Native + Expo SDK 58 + TypeScript + Expo Router** mobile application for StudyOS students.  
Connects directly to the existing StudyOS Supabase backend (same student accounts, tables, and RLS policies as the website).

> **Student-Only:** Institute Command Center, Teacher Workspace, and Institute Admin interfaces are intentionally excluded. Student features connected to shared backend tables (SOS Sync Key, Coaching timetable locks, broadcast tasks/tests, and `/join/[code]` invite flow) are fully preserved.

## Quick Start

1. **Install dependencies:**
   ```bash
   cd mobile
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Set:
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
   - *(Never put `SUPABASE_SERVICE_ROLE_KEY` in this app.)*

3. **Run in development:**
   ```bash
   npm run android
   # or
   npx expo start
   ```

4. **Typecheck & domain tests:**
   ```bash
   npm run typecheck
   npm run test:logic
   ```

5. **Optional Database Migration (for direct invite-code joining):**
   If you want students on Android to preview & join institutes directly via `INST-XXXXXX` invite links without a service-role key, apply the additive, non-destructive migration at:
   `../supabase/migrations/005_mobile_student_rpcs.sql`

## Building Android APK / Play Store AAB

```bash
# Preview APK (internal testing)
npx eas-cli@latest build -p android --profile preview

# Production AAB (Google Play Store)
npx eas-cli@latest build -p android --profile production
```

## Key Architecture

- `src/app/` — Expo Router file-based navigation (Auth, Onboarding, Floating Tabs, Subjects, Exams, Analytics, Study Vault, Notifications, Profile, Settings, Smart Plan, Share Card, `/join/[code]`)
- `src/theme/tokens.ts` — Midnight Aurora OLED dark design system
- `src/components/ui/` — Native mobile UI primitives (`Screen`, `GlassCard`, `Button`, `Input`, `Badge`, `Chip`, `BottomSheet`, `EmptyState`, `ConfirmDialog`, `AppHeader`)
- `src/components/charts/StudyCharts.tsx` — Native `react-native-svg` charts (`ProgressRing`, `WeeklyBarChart`, `SubjectDonutChart`, 7-row `ConsistencyHeatmap90`)
- `src/lib/supabase.ts` — Chunked hardware-encrypted `expo-secure-store` session adapter (handles JWT sessions > 2 KB on Android)
- `src/lib/notifications.ts` — Native Android `expo-notifications` channels, focus timer alarm, and smart reminder scheduler
- `src/lib/focus-storage.ts` — Active focus timer crash/background recovery
- `src/lib/vault-storage.ts` — Scoped device Study Vault (`AsyncStorage`) with bulk `Q :: A` import & JSON export/restore
