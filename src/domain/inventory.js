import { daysBetween } from './dates.js'
import { isScheduled, pillsPerDay, displayName, isActiveOn } from './meds.js'
import { medSlots } from './slots.js'

// Pills in the bottle are never stored. They're worked out from the history:
//   start with the starting count, take away each dose, add each refill,
//   and a correction ("Fix count") resets the count to what you counted at that moment.
// Events are applied in time order, so a dose backfilled to before a correction doesn't
// change the count you typed in (you counted the bottle after it).
// Doses marked "not from my bottle" (a hospital dose) count for safety but not here.
export function remainingPills(med, logs, adjustments, at = null) {
  const events = [
    ...logs
      .filter((l) => l.med_id === med.id && l.from_bottle !== false)
      .map((l) => ({ t: +new Date(l.taken_at), kind: 'dose', n: Number(l.pills) })),
    ...adjustments.filter((a) => a.med_id === med.id).map((a) => ({ t: +new Date(a.at), kind: a.kind, n: Number(a.quantity) })),
  ]
    .filter((e) => at == null || e.t <= +at)
    .sort((a, b) => a.t - b.t)

  let count = Number(med.start_count) || 0
  for (const e of events) {
    if (e.kind === 'dose') count -= e.n
    else if (e.kind === 'refill') count += e.n
    else if (e.kind === 'correction') count = e.n
  }
  return +count.toFixed(3)
}

// Whole days of supply at the scheduled rate (null for as-needed meds).
export function daysOfSupply(med, remaining) {
  if (!isScheduled(med)) return null
  const perDay = pillsPerDay(med)
  if (!perDay) return null
  return Math.max(0, Math.floor(remaining / perDay))
}

// Pills still needed to finish the course from now: today's slots not yet logged,
// plus every slot on the days after today up to the end date.
export function pillsToFinishCourse(med, logs, settings, today, now) {
  if (!med.course_end) return Infinity
  if (today > med.course_end) return 0
  const slots = medSlots(med, settings)
  const loggedToday = new Set(logs.filter((l) => l.med_id === med.id && l.slot_date === today).map((l) => l.slot))
  const todayLeft = slots.filter((s) => !loggedToday.has(s.key)).length
  const laterDays = Math.max(0, daysBetween(today, med.course_end))
  return (todayLeft + laterDays * slots.length) * Number(med.pills_per_dose)
}

export function daysLeftText(days, remaining) {
  if (remaining <= 0) return 'Out of pills'
  if (days <= 0) return 'Less than a day left'
  return days === 1 ? '1 day left' : `${days} days left`
}

// Banners for the top of Today: scheduled meds on their course with low_days or fewer
// days left, unless the course ends before the bottle runs out.
export function lowSupplyWarnings({ meds, logs, adjustments, settings, today, now }) {
  const out = []
  for (const med of meds) {
    if (!isScheduled(med) || !isActiveOn(med, today)) continue
    const remaining = remainingPills(med, logs, adjustments)
    const days = daysOfSupply(med, remaining)
    if (days == null || days > settings.low_days) continue
    if (remaining >= pillsToFinishCourse(med, logs, settings, today, now)) continue
    const name = displayName(med)
    const left = remaining <= 0 ? 'out of pills' : days <= 0 ? `less than a day left (${remaining} pill${remaining === 1 ? '' : 's'})` : daysLeftText(days, remaining)
    const message =
      med.refills_remaining > 0
        ? `${name}: ${left}. Time to request a refill.`
        : `${name}: ${left}, no refills on file. Call your doctor if you still need it.`
    out.push({ med, days, remaining, message, refills: med.refills_remaining > 0 })
  }
  return out
}

// The quantity offered by "Refill with the same quantity": the last refill's size,
// or the starting count.
export function usualFill(med, adjustments) {
  const refills = adjustments.filter((a) => a.med_id === med.id && a.kind === 'refill').sort((a, b) => new Date(a.at) - new Date(b.at))
  return refills.length ? Number(refills.at(-1).quantity) : Number(med.start_count)
}


