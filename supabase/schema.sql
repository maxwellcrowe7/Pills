-- Med Tracker v0.1 schema.
-- Run once in the Supabase SQL editor of the shared "Personal Tools" project.
-- Tables are prefixed med_ because the project is shared with other apps (Upkeep uses habit_).
-- Every table is owner-only via RLS, and user_id fills itself in from the signed-in user.

-- ========== medications ==========
create table public.med_medications (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name              text not null check (length(trim(name)) > 0),
  common_name       text,
  purpose           text,
  strength          text,                       -- free text: "500 mg", "8.6 mg / 50 mg"
  mg_per_pill       numeric check (mg_per_pill > 0),  -- for an mg daily max; read from strength when it's a plain "500 mg"
  pills_per_dose    numeric not null default 1 check (pills_per_dose > 0),
  kind              text not null check (kind in ('scheduled', 'as_needed')),
  slots             text[] not null default '{}' check (slots <@ array['morning','midday','evening','bedtime']),
  min_gap_hours     numeric check (min_gap_hours > 0),
  daily_max         numeric check (daily_max > 0),
  daily_max_unit    text not null default 'pills' check (daily_max_unit in ('pills', 'mg')),
  course_start      date,
  course_end        date,                       -- inclusive; null = ongoing. "14 days" is saved as an end date
  start_count       numeric not null default 0 check (start_count >= 0),
  refills_remaining int not null default 0 check (refills_remaining >= 0),
  notes             text,
  archived          boolean not null default false,
  sort_order        int not null default 0,
  created_at        timestamptz not null default now(),

  unique (id, user_id),  -- target for the composite foreign keys below
  constraint course_order check (course_end is null or course_start is null or course_end >= course_start),
  constraint scheduled_needs_slots check (kind <> 'scheduled' or cardinality(slots) > 0)
);

-- ========== dose_logs (one row per dose taken) ==========
create table public.med_dose_logs (
  id          uuid primary key default gen_random_uuid(),
  med_id      uuid not null,
  user_id     uuid not null default auth.uid(),
  taken_at    timestamptz not null,
  pills       numeric not null check (pills > 0),
  slot        text check (slot in ('morning','midday','evening','bedtime')),  -- the Today slot it ticks off
  slot_date   date,                                                           -- the day that slot belongs to
  from_bottle boolean not null default true,  -- false: a dose from elsewhere (hospital); counts for safety, not the pill count
  note        text,
  created_at  timestamptz not null default now(),
  -- Composite key: a log can only point at one of your own meds.
  foreign key (med_id, user_id) references public.med_medications (id, user_id) on delete cascade,
  constraint slot_pair check ((slot is null) = (slot_date is null))
);
create index med_dose_logs_med_time on public.med_dose_logs (med_id, taken_at);
-- One tick per med per slot per day.
create unique index med_dose_logs_one_per_slot on public.med_dose_logs (med_id, slot, slot_date) where slot is not null;

-- ========== count_adjustments (Fix count and refills) ==========
create table public.med_count_adjustments (
  id             uuid primary key default gen_random_uuid(),
  med_id         uuid not null,
  user_id        uuid not null default auth.uid(),
  kind           text not null check (kind in ('correction', 'refill')),
  quantity       numeric not null check (quantity >= 0),  -- correction: the count you found; refill: pills added
  at             timestamptz not null default now(),
  refills_before int,   -- refills: so deleting one from history can put the refill count back
  refills_after  int,
  note           text,
  created_at     timestamptz not null default now(),
  foreign key (med_id, user_id) references public.med_medications (id, user_id) on delete cascade,
  constraint refill_adds_pills check (kind <> 'refill' or quantity > 0)
);
create index med_count_adjustments_med_time on public.med_count_adjustments (med_id, at);

-- ========== settings (one row per user) ==========
create table public.med_settings (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  morning    time not null default '07:00',
  midday     time not null default '15:00',
  evening    time not null default '19:00',
  bedtime    time not null default '23:00',
  low_days   int  not null default 3 check (low_days between 0 and 60),
  updated_at timestamptz not null default now()
);

-- ========== Row Level Security: owner-only ==========
alter table public.med_medications       enable row level security;
alter table public.med_dose_logs         enable row level security;
alter table public.med_count_adjustments enable row level security;
alter table public.med_settings          enable row level security;

create policy "own rows" on public.med_medications       for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.med_dose_logs         for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.med_count_adjustments for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.med_settings          for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Auto-expose is off in this project, so grant explicitly. Nothing for anon.
grant select, insert, update, delete on public.med_medications       to authenticated;
grant select, insert, update, delete on public.med_dose_logs         to authenticated;
grant select, insert, update, delete on public.med_count_adjustments to authenticated;
grant select, insert, update, delete on public.med_settings          to authenticated;

-- Live updates between devices (phone and laptop).
alter publication supabase_realtime add table public.med_medications, public.med_dose_logs, public.med_count_adjustments, public.med_settings;
