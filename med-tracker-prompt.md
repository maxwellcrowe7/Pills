# Med Tracker — Claude Code build prompt (Phase 1)

## What I want
A small medication tracker web app. Same stack as my other tools: a static HTML/JS app hosted on GitHub Pages with a Supabase backend. I'll save it to my iPhone home screen from Safari, so it needs to work well on a phone screen first.

It's for my knee surgery recovery right now, but build it general so I can reuse it for any regimen later (daily vitamins, allergy meds, etc.). Think of it like my Upkeep app, but for meds with a pill counter.

Before you start coding, read this whole prompt, then ask me any questions you have, one or two at a time. Don't guess on things that matter.

## Phase 1 scope (build this now)
1. Add, edit and archive medications.
2. A "Today" view showing what's due in each time slot, with a checkbox to log each dose.
3. As-needed meds with a "took one" button and a "next dose OK at…" time.
4. Pills remaining per med, which goes down as doses are logged.
5. Safety warnings (minimum gap and daily max).
6. A dose history I can look back through and edit.

## Phase 2 (do NOT build yet)
Push notifications via Supabase (cron + Edge Function + web push) and a manifest file so iPhone treats it as an installed app. Keep the code tidy so this is easy to add later, but don't build it now. A basic manifest is fine to include if it's trivial.

## Medication fields
Each med needs:
- Name and common name (e.g. "Acetaminophen" / "Tylenol")
- Purpose: one short line saying what it's for, shown on the med card right under the name (e.g. "Anti-nausea"). I want to understand what I'm taking, not just take pills blindly.
- Strength per pill (free text, since some are combo pills like "8.6 mg / 50 mg")
- Pills per dose
- Type: **scheduled** or **as needed**
- Scheduled meds: which time slots (Morning, Midday, Evening, Bedtime — pick any combination)
- Minimum gap between doses, in hours (optional)
- Daily max, in pills or mg per 24 hours (optional)
- Course: start date and either number of days or an end date (optional — ongoing if blank). Once a course ends, the med should drop off the Today view on its own.
- Starting pill count in the bottle
- Refills remaining
- Notes (free text, e.g. "for nausea", "chew and swallow")

## Time slots
The slots are labels, not exact times. Let me set a clock time for each one in a settings screen (e.g. Morning = 7:00am, Midday = 1:00pm). Those times decide the order and when something counts as "due" or "overdue." Default to Morning 7am, Midday 3pm, Evening 7pm, Bedtime 11pm. (These are picked on purpose: Morning, Midday and Bedtime are 8 hours apart for my acetaminophen, and Morning and Evening are 12 hours apart for my aspirin.)

## Logging doses
- Checking a box logs the dose with the current time, but I must be able to change the time when I log it. I'm going to backfill yesterday's doses.
- Each log subtracts pills-per-dose from that med's remaining count.
- Unchecking or deleting a log puts the pills back.
- I need to be able to log a dose for a past day, not just today.

## Pill counts
- Remaining = starting count − pills logged, plus any corrections.
- A "Fix count" button per med to type in the real number (dropped a pill, miscounted). This is for corrections only, not refills.
- Show "days of supply left" on each med card, based on pills remaining and the scheduled doses per day. Skip this for as-needed meds, since their daily use varies; show only the pill count for those.
- Running-low heads-up: when a scheduled med has 3 days or fewer left (make the threshold a setting), show a banner at the top of the Today view so I see it right away, not buried on the card. Pharmacies and doctors' offices need a day or two, so this needs to be hard to miss.
  - If it has refills left: "Tylenol: 3 days left. Time to request a refill."
  - If it has no refills left: "Tylenol: 3 days left, no refills on file. Call your doctor if you still need it."
  - Don't warn about a med whose course ends before it runs out (e.g. meloxicam will end right as the bottle empties).

## Refills
Each med gets a separate "Refill" button.
- **Refills remaining > 0:** ask "Refill with the same quantity (X pills)?" with Yes, or a field to enter a different quantity. On save, add the pills to the remaining count and lower refills remaining by one. When it hits zero, the med shows "No refills left."
- **Refills remaining = 0:** still allow it, but warn first: "This prescription has no refills on file. Did your doctor approve a new one?" If I confirm, let me enter the quantity and, optionally, how many refills the new prescription has.
- Every refill is saved in the history with date and quantity, so I can see when I picked each one up.

## Safety warnings
- If logging a dose would break the minimum gap since the last dose, warn me ("Last dose 5h ago — minimum is 8h") but still let me log it after I confirm.
- If logging a dose would push me over the daily max in the past 24 hours (rolling, not calendar day), show a stronger warning before saving.
- For as-needed meds, show "Last taken at X · next OK at Y" on the card.

## My current meds (seed these)
Surgery was December 17, 2026. All courses start that day.

| Med | Strength | Per dose | Type | Slots / rule | Min gap | Daily max | Course | Count | Refills |
|---|---|---|---|---|---|---|---|---|---|
| Acetaminophen (Tylenol) | 500 mg | 2 tabs | Scheduled | Morning, Midday, Bedtime | 8 h | 4000 mg (8 tabs) | ongoing | 84 | 1 |
| Aspirin chewable | 81 mg | 1 tab | Scheduled | Morning, Evening | — | — | 42 days | 84 | 0 |
| Meloxicam (Mobic) | 15 mg | 1 tab | Scheduled | Morning | — | — | 14 days | 14 | 0 |
| Sennosides-docusate | 8.6 mg / 50 mg | 1 tab | Scheduled | Morning | — | — | ongoing | 20 | 0 |
| Ondansetron ODT (Zofran) | 4 mg | 1 tab | As needed — nausea | every 8 h | 8 h | — | ongoing | (ask me) | 0 |
| Oxycodone IR | 5 mg | 1 tab | As needed — pain | every 4 h | 4 h | — | ongoing | 18 | 0 |

Purpose lines to seed:
- Acetaminophen: Pain and fever relief
- Aspirin 81 mg: Blood clot prevention after surgery
- Meloxicam: Anti-inflammatory — pain and swelling
- Sennosides-docusate: Stool softener + laxative — prevents constipation from oxycodone
- Ondansetron ODT: Anti-nausea
- Oxycodone: Opioid for strong pain

Note: the hospital gave 1000 mg acetaminophen on Dec 17 at 9:28am — let me log that as a past dose.

## Data (Supabase)
Use the same Supabase setup pattern as my Upkeep app. Roughly:
- `medications` — the fields above
- `dose_logs` — med id, time taken, pills taken, note
- `count_adjustments` — med id, new count or delta, reason (correction / refill), time
- `settings` — slot times

Calculate remaining counts from logs plus adjustments instead of storing a number that can drift. Explain to me why you chose the schema you did.

## How I want you to work
- Build in small steps and tell me how to test each one before moving on.
- Explain the "why" behind choices that are probably new to me.
- End with a short TL;DR and a list of the steps I need to take (Supabase tables, GitHub Pages, etc.).
