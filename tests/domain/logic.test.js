import { describe, it, expect } from 'vitest'
import { remainingPills, daysOfSupply, lowSupplyWarnings, usualFill } from '../../src/domain/inventory.js'
import { doseWarnings, nextDoseInfo } from '../../src/domain/safety.js'
import { daySchedule, slotStatus } from '../../src/domain/schedule.js'
import { isActiveOn, maxPills, endFromDays, mgPerPill, courseProgress } from '../../src/domain/meds.js'
import { DEFAULT_SETTINGS, orderedSlots } from '../../src/domain/slots.js'
import { atTime, addDays } from '../../src/domain/dates.js'

const at = (day, time) => atTime(day, time).toISOString()
const tylenol = {
  id: 't', name: 'Acetaminophen', common_name: 'Tylenol', kind: 'scheduled', slots: ['morning', 'midday', 'bedtime'],
  pills_per_dose: 2, strength: '500 mg', daily_max: 4000, daily_max_unit: 'mg', min_gap_hours: 8, start_count: 84,
  refills_remaining: 1, course_start: '2026-12-17', course_end: null, archived: false,
}
const log = (id, med, taken_at, pills = med.pills_per_dose, extra = {}) => ({ id, med_id: med.id, taken_at, pills, slot: null, slot_date: null, from_bottle: true, ...extra })

describe('pill counts', () => {
  it('subtracts doses, adds refills, and a correction resets the count at that moment', () => {
    const logs = [log('1', tylenol, at('2026-12-17', '07:00')), log('2', tylenol, at('2026-12-17', '15:00')), log('3', tylenol, at('2026-12-18', '07:00'))]
    const adj = [
      { med_id: 't', kind: 'correction', quantity: 79, at: at('2026-12-17', '20:00') },
      { med_id: 't', kind: 'refill', quantity: 84, at: at('2026-12-18', '10:00') },
    ]
    expect(remainingPills(tylenol, logs.slice(0, 2), [])).toBe(80)
    // 84 − 2 − 2 → corrected to 79 → − 2 → + 84
    expect(remainingPills(tylenol, logs, adj)).toBe(161)
  })

  it('a dose backfilled before a correction does not change the corrected count', () => {
    const adj = [{ med_id: 't', kind: 'correction', quantity: 50, at: at('2026-12-18', '12:00') }]
    expect(remainingPills(tylenol, [log('1', tylenol, at('2026-12-18', '07:00'))], adj)).toBe(50)
  })

  it('doses not from the bottle are not counted', () => {
    expect(remainingPills(tylenol, [log('1', tylenol, at('2026-12-17', '09:28'), 2, { from_bottle: false })], [])).toBe(84)
  })

  it('days of supply uses the scheduled rate, none for as-needed', () => {
    expect(daysOfSupply(tylenol, 18)).toBe(3)
    expect(daysOfSupply({ ...tylenol, kind: 'as_needed' }, 18)).toBe(null)
  })

  it('offers the last refill size, else the starting count', () => {
    expect(usualFill(tylenol, [])).toBe(84)
    expect(usualFill(tylenol, [{ med_id: 't', kind: 'refill', quantity: 60, at: at('2026-12-18', '10:00') }])).toBe(60)
  })
})

describe('running-low banner', () => {
  const ctx = (med, remaining, today = '2026-12-20') => ({
    meds: [med],
    logs: [],
    adjustments: [{ med_id: med.id, kind: 'correction', quantity: remaining, at: at('2026-12-19', '23:59') }],
    settings: DEFAULT_SETTINGS,
    today,
    now: atTime(today, '06:00'),
  })

  it('warns at 3 days or fewer, with the refill wording', () => {
    const [w] = lowSupplyWarnings(ctx(tylenol, 18))
    expect(w.message).toBe('Tylenol: 3 days left. Time to request a refill.')
    expect(lowSupplyWarnings(ctx(tylenol, 24))).toHaveLength(0)
  })

  it('says to call the doctor when there are no refills', () => {
    const [w] = lowSupplyWarnings(ctx({ ...tylenol, refills_remaining: 0 }, 12))
    expect(w.message).toBe('Tylenol: 2 days left, no refills on file. Call your doctor if you still need it.')
  })

  it("doesn't warn when the course ends before the bottle runs out", () => {
    const meloxicam = { ...tylenol, id: 'm', common_name: 'Mobic', slots: ['morning'], pills_per_dose: 1, course_end: endFromDays('2026-12-17', 14) }
    // Dec 28: 3 pills left, and morning doses Dec 28, 29, 30 finish the course.
    expect(lowSupplyWarnings(ctx(meloxicam, 3, '2026-12-28'))).toHaveLength(0)
    expect(lowSupplyWarnings(ctx(meloxicam, 2, '2026-12-28'))).toHaveLength(1)
  })
})

describe('review fixes', () => {
  it('says less than a day, not out of pills, when a few are left', async () => {
    const { daysLeftText } = await import('../../src/domain/inventory.js')
    expect(daysLeftText(0, 4)).toBe('Less than a day left')
    expect(daysLeftText(0, 0)).toBe('Out of pills')
    const ctx = {
      meds: [tylenol], logs: [], settings: DEFAULT_SETTINGS, today: '2026-12-20', now: atTime('2026-12-20', '06:00'),
      adjustments: [{ med_id: 't', kind: 'correction', quantity: 4, at: at('2026-12-19', '23:59') }],
    }
    expect(lowSupplyWarnings(ctx)[0].message).toBe('Tylenol: less than a day left (4 pills). Time to request a refill.')
  })
  it('warns about both neighbours when a backfill is squeezed between two doses', () => {
    const logs = [log('1', tylenol, at('2026-12-18', '07:00')), log('2', tylenol, at('2026-12-18', '15:00'))]
    expect(doseWarnings(tylenol, logs, atTime('2026-12-18', '11:00'), 2).filter((w) => w.kind === 'gap')).toHaveLength(2)
  })
})

describe('courses', () => {
  it('a 14-day course starting Dec 17 ends Dec 30 and drops off after', () => {
    const med = { ...tylenol, course_end: endFromDays('2026-12-17', 14) }
    expect(med.course_end).toBe('2026-12-30')
    expect(isActiveOn(med, '2026-12-30')).toBe(true)
    expect(isActiveOn(med, '2026-12-31')).toBe(false)
    expect(isActiveOn(med, '2026-12-16')).toBe(false)
    expect(courseProgress(med, '2026-12-18')).toBe('Day 2 of 14')
  })
  it('archived meds are never active', () => {
    expect(isActiveOn({ ...tylenol, archived: true }, '2026-12-18')).toBe(false)
  })
})

describe('safety warnings', () => {
  it('warns when closer than the minimum gap', () => {
    const logs = [log('1', tylenol, at('2026-12-18', '07:00'))]
    const now = atTime('2026-12-18', '12:00')
    const [w] = doseWarnings(tylenol, logs, now, 2, null, now)
    expect(w.text).toBe('Last dose 5h ago — minimum is 8h.')
    expect(doseWarnings(tylenol, logs, atTime('2026-12-18', '15:00'), 2)).toHaveLength(0)
  })

  it('checks the gap to a later dose when backfilling', () => {
    const logs = [log('1', tylenol, at('2026-12-18', '07:00'))]
    const [w] = doseWarnings(tylenol, logs, atTime('2026-12-18', '03:00'), 2)
    expect(w.text).toMatch(/Next logged dose is 4h later/)
  })

  it('warns harder when a rolling 24 hours would go over the daily max', () => {
    const logs = ['2026-12-17T23:00', '2026-12-18T07:00', '2026-12-18T15:00', '2026-12-18T19:00'].map((t, i) => log(String(i), tylenol, new Date(t).toISOString()))
    expect(maxPills(tylenol)).toBe(8)
    const w = doseWarnings(tylenol, logs, new Date('2026-12-18T22:00'), 2)
    expect(w.find((x) => x.level === 'danger').text).toBe("That's 10 pills (5000 mg) in 24 hours. The daily max is 8 pills (4000 mg).")
    // Rolling, not calendar: the 23:00 dose on the 17th has dropped out by 23:30 on the 18th.
    expect(doseWarnings(tylenol, logs, new Date('2026-12-18T23:30'), 2).filter((x) => x.level === 'danger')).toHaveLength(0)
  })

  it('ignores the log being edited', () => {
    const logs = [log('1', tylenol, at('2026-12-18', '07:00'))]
    expect(doseWarnings(tylenol, logs, atTime('2026-12-18', '08:00'), 2, '1')).toHaveLength(0)
  })

  it('as-needed: last taken and next OK time', () => {
    const oxy = { ...tylenol, id: 'o', kind: 'as_needed', min_gap_hours: 4, daily_max: null, pills_per_dose: 1 }
    const info = nextDoseInfo(oxy, [log('1', oxy, at('2026-12-18', '08:15'), 1)], atTime('2026-12-18', '10:00'))
    expect(info.okNow).toBe(false)
    expect(info.nextOk.getHours()).toBe(12)
    expect(info.nextOk.getMinutes()).toBe(15)
    expect(nextDoseInfo(oxy, [], new Date()).okNow).toBe(true)
  })
})

describe('Today schedule', () => {
  it('groups by slot in clock order and marks status', () => {
    const settings = { ...DEFAULT_SETTINGS, morning: '07:00', midday: '15:00', bedtime: '23:00' }
    const logs = [log('1', tylenol, at('2026-12-18', '07:05'), 2, { slot: 'morning', slot_date: '2026-12-18' })]
    const s = daySchedule({ meds: [tylenol], logs, settings, day: '2026-12-18', now: atTime('2026-12-18', '14:30') })
    expect(s.map((x) => x.key)).toEqual(['morning', 'midday', 'bedtime'])
    expect(s.map((x) => x.items[0].status)).toEqual(['done', 'due', 'upcoming'])
    expect(slotStatus(atTime('2026-12-18', '07:00'), atTime('2026-12-18', '09:30'))).toBe('overdue')
  })
  it('slot order follows the clock times', () => {
    expect(orderedSlots({ ...DEFAULT_SETTINGS, bedtime: '05:00' })[0].key).toBe('bedtime')
  })
  it('mg per pill is read from a plain strength, not a combo', () => {
    expect(mgPerPill({ strength: '500 mg' })).toBe(500)
    expect(mgPerPill({ strength: '8.6 mg / 50 mg' })).toBe(null)
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
})
