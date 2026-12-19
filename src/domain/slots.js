// Time slots are labels with a clock time the user sets in Settings. The clock time
// decides the order on Today and when a dose counts as due or overdue.
export const SLOTS = [
  { key: 'morning', label: 'Morning' },
  { key: 'midday', label: 'Midday' },
  { key: 'evening', label: 'Evening' },
  { key: 'bedtime', label: 'Bedtime' },
]

// Morning, Midday and Bedtime are 8 hours apart; Morning and Evening are 12 apart.
export const DEFAULT_SETTINGS = {
  morning: '07:00',
  midday: '15:00',
  evening: '19:00',
  bedtime: '23:00',
  low_days: 3,
}

export const slotLabel = (key) => SLOTS.find((s) => s.key === key)?.label ?? key

// Slots in clock order, each with its time.
export function orderedSlots(settings) {
  return SLOTS.map((s) => ({ ...s, time: settings[s.key] })).sort((a, b) => a.time.localeCompare(b.time))
}

// A med's slots in clock order.
export function medSlots(med, settings) {
  return orderedSlots(settings).filter((s) => med.slots?.includes(s.key))
}
