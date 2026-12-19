import { atTime } from './dates.js'
import { isActiveOn, isScheduled } from './meds.js'
import { orderedSlots } from './slots.js'

// When an unlogged scheduled dose counts as due or overdue, relative to its slot time.
export const DUE_BEFORE_MIN = 60 // shows as "due" from an hour before
export const OVERDUE_AFTER_MIN = 120 // and "overdue" two hours after

export function slotStatus(slotAt, now) {
  const diff = (+now - +slotAt) / 60000
  if (diff < -DUE_BEFORE_MIN) return 'upcoming'
  if (diff <= OVERDUE_AFTER_MIN) return 'due'
  return 'overdue'
}

// The log that ticks off a med's slot on a day, if any.
export const slotLog = (logs, med, slot, day) => logs.find((l) => l.med_id === med.id && l.slot === slot && l.slot_date === day)

// Today's (or any day's) scheduled doses grouped by slot, in clock order. Empty slots
// are left out. Each item: { med, log, status: 'done' | 'upcoming' | 'due' | 'overdue' }.
export function daySchedule({ meds, logs, settings, day, now }) {
  const active = meds.filter((m) => isScheduled(m) && isActiveOn(m, day))
  return orderedSlots(settings)
    .map((slot) => {
      const at = atTime(day, slot.time)
      const items = active
        .filter((m) => m.slots?.includes(slot.key))
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name))
        .map((med) => {
          const log = slotLog(logs, med, slot.key, day)
          return { med, log, status: log ? 'done' : slotStatus(at, now) }
        })
      return { ...slot, at, items }
    })
    .filter((s) => s.items.length)
}

export const asNeededFor = (meds, day) =>
  meds.filter((m) => !isScheduled(m) && isActiveOn(m, day)).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name))
