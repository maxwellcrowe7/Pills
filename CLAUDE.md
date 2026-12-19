# CLAUDE.md

Med tracker ("Meds"). Vue 3 + Vite + Supabase, GitHub Pages via `.github/workflows/deploy.yml`
(push to `main` deploys; `npm test` must pass). Mirrors the Upkeep app's structure.

- Business rules live in `src/domain/` with tests in `tests/domain/`. Add a test for any new rule.
- Pill counts are never stored: `remainingPills()` replays doses, refills and corrections in time order.
- `supabaseRepo.js` and `memoryRepo.js` share one interface; change both or demo mode breaks.
- Supabase project is shared: only touch `med_` tables. Every table: RLS owner-only, grants to
  `authenticated`, in the realtime publication. Schema changes get a dated
  `supabase/migrations-YYYY-MM-DD-<name>.sql` AND an update to `supabase/schema.sql`.
- Only the anon key belongs in the app.
- UI changes: run `npm run ui-check` (see README) and look at the screenshots.
