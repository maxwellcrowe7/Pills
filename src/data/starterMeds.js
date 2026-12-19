import { endFromDays } from '../domain/meds.js'

// The post-surgery regimen (surgery Dec 17, 2026; every course starts that day).
// Offered as a one-tap "Add my starter meds" on an empty account, and used for demo mode.
const START = '2026-12-17'

const base = {
  course_start: START,
  course_end: null,
  min_gap_hours: null,
  daily_max: null,
  daily_max_unit: 'pills',
  mg_per_pill: null,
  slots: [],
  notes: null,
  archived: false,
}

export const starterMeds = () => [
  {
    ...base,
    sort_order: 1,
    name: 'Acetaminophen',
    common_name: 'Tylenol',
    purpose: 'Pain and fever relief',
    strength: '500 mg',
    pills_per_dose: 2,
    kind: 'scheduled',
    slots: ['morning', 'midday', 'bedtime'],
    min_gap_hours: 8,
    daily_max: 4000,
    daily_max_unit: 'mg',
    mg_per_pill: 500,
    start_count: 84,
    refills_remaining: 1,
  },
  {
    ...base,
    sort_order: 2,
    name: 'Aspirin chewable',
    common_name: 'Aspirin 81 mg',
    purpose: 'Blood clot prevention after surgery',
    strength: '81 mg',
    pills_per_dose: 1,
    kind: 'scheduled',
    slots: ['morning', 'evening'],
    course_end: endFromDays(START, 42),
    start_count: 84,
    refills_remaining: 0,
    notes: 'Chew and swallow',
  },
  {
    ...base,
    sort_order: 3,
    name: 'Meloxicam',
    common_name: 'Mobic',
    purpose: 'Anti-inflammatory — pain and swelling',
    strength: '15 mg',
    pills_per_dose: 1,
    kind: 'scheduled',
    slots: ['morning'],
    course_end: endFromDays(START, 14),
    start_count: 14,
    refills_remaining: 0,
  },
  {
    ...base,
    sort_order: 4,
    name: 'Sennosides-docusate',
    common_name: null,
    purpose: 'Stool softener + laxative — prevents constipation from oxycodone',
    strength: '8.6 mg / 50 mg',
    pills_per_dose: 1,
    kind: 'scheduled',
    slots: ['morning'],
    start_count: 20,
    refills_remaining: 0,
  },
  {
    ...base,
    sort_order: 5,
    name: 'Ondansetron ODT',
    common_name: 'Zofran',
    purpose: 'Anti-nausea',
    strength: '4 mg',
    pills_per_dose: 1,
    kind: 'as_needed',
    min_gap_hours: 8,
    start_count: 11,
    refills_remaining: 0,
    notes: 'Dissolves on the tongue. For nausea.',
  },
  {
    ...base,
    sort_order: 6,
    name: 'Oxycodone IR',
    common_name: 'Oxycodone',
    purpose: 'Opioid for strong pain',
    strength: '5 mg',
    pills_per_dose: 1,
    kind: 'as_needed',
    min_gap_hours: 4,
    start_count: 18,
    refills_remaining: 0,
    notes: 'For pain',
  },
]

// Ondansetron's 11 was counted on Dec 18, 2026 (evening), not when it was filled, so it's
// also saved as a count at that moment. Backfilled doses before then won't lower it.
export const ZOFRAN_COUNT = { quantity: 11, at: new Date(2026, 11, 18, 18, 0).toISOString(), note: 'Counted the bottle' }

// The hospital's 1000 mg acetaminophen on Dec 17 at 9:28am: counts for safety
// (gap, daily max) but didn't come out of the bottle.
export const hospitalDose = (acetaminophenId) => ({
  med_id: acetaminophenId,
  taken_at: new Date(2026, 11, 17, 9, 28).toISOString(),
  pills: 2,
  slot: null,
  slot_date: null,
  from_bottle: false,
  note: 'Given at the hospital',
})
