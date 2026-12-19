import { formatDuration, formatTime } from './dates.js'
import { maxPills, pillsWithMg, plural, mgPerPill } from './meds.js'

const HOUR = 3600000
const DAY = 24 * HOUR

// Warnings before saving a dose of `med` taken at `at`. They never block: the user
// confirms and it's saved anyway. `ignoreId` leaves out the log being edited.
//   caution: closer than the minimum gap to the dose before (or after, when backfilling)
//   danger:  would go over the daily max in any rolling 24 hours that includes this dose
export function doseWarnings(med, logs, at, pills, ignoreId = null, now = Date.now()) {
  const t = +new Date(at)
  const mine = logs
    .filter((l) => l.med_id === med.id && l.id !== ignoreId)
    .map((l) => ({ t: +new Date(l.taken_at), pills: Number(l.pills) }))
    .sort((a, b) => a.t - b.t)
  const warnings = []

  const gap = Number(med.min_gap_hours)
  if (gap) {
    const before = mine.filter((l) => l.t <= t).at(-1)
    const after = mine.find((l) => l.t > t)
    if (before && t - before.t < gap * HOUR) {
      warnings.push({
        level: 'caution',
        kind: 'gap',
        // "ago" when logging right now; "earlier" when backfilling.
        text: `Last dose ${formatDuration(t - before.t)} ${Math.abs(+now - t) < 10 * 60000 ? 'ago' : 'earlier'} — minimum is ${gap}h.`,
      })
    }
    if (after && after.t - t < gap * HOUR) {
      warnings.push({
        level: 'caution',
        kind: 'gap',
        text: `Next logged dose is ${formatDuration(after.t - t)} later (${formatTime(after.t)}) — minimum is ${gap}h.`,
      })
    }
  }

  const max = maxPills(med)
  if (max) {
    // Every 24-hour window that contains this dose ends somewhere in [t, t + 24h).
    // The worst one ends at this dose or right at one of the later doses.
    const ends = [t, ...mine.filter((l) => l.t > t && l.t < t + DAY).map((l) => l.t)]
    let worst = 0
    for (const end of ends) {
      const total = pills + mine.filter((l) => l.t > end - DAY && l.t <= end).reduce((s, l) => s + l.pills, 0)
      worst = Math.max(worst, total)
    }
    if (worst > max + 1e-9) {
      warnings.push({
        level: 'danger',
        kind: 'max',
        text: `That's ${pillsWithMg(med, worst)} in 24 hours. The daily max is ${pillsWithMg(med, max)}.`,
      })
    }
  }
  return warnings
}

// For as-needed meds: the last dose and when the next one is OK (min gap, and the daily
// max if one is set: when enough earlier doses drop out of the 24-hour window).
export function nextDoseInfo(med, logs, now) {
  const t = +new Date(now)
  const mine = logs
    .filter((l) => l.med_id === med.id && +new Date(l.taken_at) <= t)
    .map((l) => ({ t: +new Date(l.taken_at), pills: Number(l.pills) }))
    .sort((a, b) => a.t - b.t)
  const last = mine.at(-1)
  if (!last) return { last: null, nextOk: null, okNow: true, takenIn24h: 0 }

  let nextOk = med.min_gap_hours ? last.t + Number(med.min_gap_hours) * HOUR : last.t
  const max = maxPills(med)
  const inWindow = mine.filter((l) => l.t > t - DAY)
  const takenIn24h = inWindow.reduce((s, l) => s + l.pills, 0)
  if (max) {
    // Drop the oldest doses until one more fits.
    let total = takenIn24h
    for (const l of inWindow) {
      if (total + Number(med.pills_per_dose) <= max + 1e-9) break
      total -= l.pills
      nextOk = Math.max(nextOk, l.t + DAY)
    }
  }
  return { last: new Date(last.t), nextOk: new Date(nextOk), okNow: nextOk <= t, takenIn24h }
}

export { plural, mgPerPill }
