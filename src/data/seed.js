import { starterMeds, hospitalDose, ZOFRAN_COUNT } from './starterMeds.js'
import { DEFAULT_SETTINGS } from '../domain/slots.js'
import { addDays, atTime } from '../domain/dates.js'

// Demo mode data: the starter meds plus a day and a bit of history, relative to today.
export function buildSampleData(today) {
  const meds = starterMeds().map((m, i) => ({ id: `med-${i + 1}`, user_id: 'demo', created_at: new Date(2026, 11, 17).toISOString(), ...m }))
  const byName = (n) => meds.find((m) => m.name.startsWith(n)).id
  const logs = []
  let n = 1
  const log = (name, day, slot, time, extra = {}) =>
    logs.push({
      id: `log-${n++}`,
      user_id: 'demo',
      created_at: new Date().toISOString(),
      med_id: byName(name),
      taken_at: atTime(day, time).toISOString(),
      pills: meds.find((m) => m.id === byName(name)).pills_per_dose,
      slot,
      slot_date: slot ? day : null,
      from_bottle: true,
      note: null,
      ...extra,
    })

  logs.push({ id: `log-${n++}`, user_id: 'demo', created_at: new Date().toISOString(), ...hospitalDose(byName('Acetaminophen')) })
  const y = addDays(today, -1)
  log('Acetaminophen', y, 'morning', '07:10')
  log('Aspirin', y, 'morning', '07:10')
  log('Meloxicam', y, 'morning', '07:10')
  log('Sennosides', y, 'morning', '07:12')
  log('Acetaminophen', y, 'midday', '15:05')
  log('Aspirin', y, 'evening', '19:20')
  log('Acetaminophen', y, 'bedtime', '23:00')
  log('Oxycodone', y, null, '12:30')
  log('Oxycodone', y, null, '20:45')
  log('Ondansetron', y, null, '13:00')
  log('Acetaminophen', today, 'morning', '07:05')
  log('Aspirin', today, 'morning', '07:05')
  log('Oxycodone', today, null, '08:15')

  return {
    meds,
    logs,
    adjustments: [{ id: 'adj-1', user_id: 'demo', created_at: ZOFRAN_COUNT.at, med_id: byName('Ondansetron'), kind: 'correction', ...ZOFRAN_COUNT }],
    settings: { ...DEFAULT_SETTINGS },
  }
}
