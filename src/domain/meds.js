import { addDays, daysBetween } from './dates.js'

export const displayName = (med) => med.common_name?.trim() || med.name

export const isScheduled = (med) => med.kind === 'scheduled'

// On the Today list for this day: not archived, and inside its course (start and end
// dates are inclusive; no end date means ongoing).
export function isActiveOn(med, day) {
  if (med.archived) return false
  if (med.course_start && day < med.course_start) return false
  if (med.course_end && day > med.course_end) return false
  return true
}

// Course end from a start date and a number of days (day 1 is the start date).
export const endFromDays = (start, days) => addDays(start, Number(days) - 1)
export const daysFromEnd = (start, end) => daysBetween(start, end) + 1

// "Day 2 of 42", or null when there's no fixed course.
export function courseProgress(med, today) {
  if (!med.course_start || !med.course_end) return null
  const total = daysFromEnd(med.course_start, med.course_end)
  const day = daysBetween(med.course_start, today) + 1
  if (day < 1) return `Starts ${med.course_start}`
  if (day > total) return 'Course finished'
  return `Day ${day} of ${total}`
}

export const dosesPerDay = (med) => (isScheduled(med) ? med.slots?.length ?? 0 : 0)
export const pillsPerDay = (med) => dosesPerDay(med) * Number(med.pills_per_dose)

// mg per pill: what's on the med, or read from a plain strength like "500 mg".
// Combo pills ("8.6 mg / 50 mg") have no single number, so they need it typed in.
export function mgPerPill(med) {
  if (med.mg_per_pill) return Number(med.mg_per_pill)
  const m = /^\s*(\d+(?:\.\d+)?)\s*mg\s*$/i.exec(med.strength ?? '')
  return m ? Number(m[1]) : null
}

// Daily max as a number of pills (null when there's no max, or it's in mg and the
// mg per pill isn't known).
export function maxPills(med) {
  if (!med.daily_max) return null
  if (med.daily_max_unit === 'mg') {
    const mg = mgPerPill(med)
    return mg ? Number(med.daily_max) / mg : null
  }
  return Number(med.daily_max)
}

export const plural = (n, word) => `${+Number(n).toFixed(2)} ${word}${Number(n) === 1 ? '' : 's'}`

// "2 pills (1000 mg)" when the mg is known, "2 pills" otherwise.
export function pillsWithMg(med, pills) {
  const mg = mgPerPill(med)
  return mg ? `${plural(pills, 'pill')} (${+(pills * mg).toFixed(2)} mg)` : plural(pills, 'pill')
}

export function describeMax(med) {
  if (!med.daily_max) return null
  if (med.daily_max_unit === 'mg') {
    const p = maxPills(med)
    return p ? `${+med.daily_max} mg (${plural(p, 'pill')}) per 24h` : `${+med.daily_max} mg per 24h`
  }
  return `${plural(med.daily_max, 'pill')} per 24h`
}
