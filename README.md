# Meds

A phone-first medication tracker: what's due in each time slot, as-needed doses with
"next OK at", pill counts worked out from your history, refills, running-low banners,
and safety warnings (minimum gap, rolling 24-hour max).

Same stack as Upkeep: Vue 3 + Vite, Supabase (shared "Personal Tools" project, tables
prefixed `med_`), deployed to GitHub Pages by a GitHub Action.

## Run it

    npm install
    npm run dev          # demo mode with sample data if .env.local is empty
    npm test             # logic tests (pill counts, warnings, schedule)
    npm run build

Copy `.env.example` to `.env.local` and fill in the Supabase URL and anon key to use
real data.

## UI check

    npm run dev -- --port 5180                     # demo mode
    VITE_SUPABASE_URL=http://127.0.0.1:9 VITE_SUPABASE_ANON_KEY=x npx vite --port 5181 --bypass-lock   # login screen
    npm run ui-check            # add -- --dark for dark mode

Clicks every control, selects every dropdown option, scrolls every list, screenshots each
state to `ui-check/`, and measures icon centering, row alignment, overflow, cramped
buttons, stray separators, and layout shifts on hover, scroll and sheet open.

## Layout

- `src/domain/` — pure logic, tested in `tests/domain/`: dates, slots, meds (courses,
  mg/pill maths), inventory (pill counts, days left, low-supply), safety (gap and max
  warnings, next-OK time), schedule (Today's slots and due/overdue).
- `src/data/` — `store.js` (state; every change goes through the repo first),
  `supabaseRepo.js` and `memoryRepo.js` (same interface; keep them in step),
  `starterMeds.js` (the post-surgery list), `seed.js` (demo data).
- `src/views/`, `src/components/` — screens and shared pieces.
- `supabase/schema.sql` — the full schema. Run it once in the SQL editor.

## Phase 2 (not built)

Push reminders: a Supabase cron job + Edge Function + Web Push, plus a service worker
registered from `src/main.js`. The manifest and icons are already in `public/`.
