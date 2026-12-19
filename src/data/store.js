import { reactive } from 'vue'
import { DEFAULT_SETTINGS } from '../domain/slots.js'
import { starterMeds, hospitalDose, ZOFRAN_COUNT } from './starterMeds.js'

// Shared app state. Views read from here; every change goes through the repo first,
// then lands in state, so the screen only ever shows what was saved.
export const state = reactive({
  ready: false,
  demo: false,
  error: '', // last failed load or save, shown as a banner
  email: '',
  meds: [],
  logs: [],
  adjustments: [],
  settings: { ...DEFAULT_SETTINGS },
})

let repo

export async function initStore(newRepo) {
  repo = tracked(newRepo)
  Object.assign(state, await repo.load(), { ready: true, demo: repo.mode === 'demo' })
}

// Saves are counted so a background refresh never lands on top of one.
let saving = 0
let saves = 0
function tracked(r) {
  const wrap = (fn) => async (...args) => {
    saving++
    saves++
    try {
      return await fn.apply(r, args)
    } catch (e) {
      state.error = `Couldn't save: ${e.message}`
      throw e
    } finally {
      saving--
    }
  }
  return { ...r, insert: wrap(r.insert), update: wrap(r.update), remove: wrap(r.remove), saveSettings: wrap(r.saveSettings) }
}

// Pull everything again, to pick up changes made on another device.
export async function refreshStore() {
  if (!repo || repo.mode === 'demo' || saving) return
  const before = saves
  const data = await repo.load()
  if (saving || saves !== before) return
  Object.assign(state, data)
}

const replaceIn = (list, row) => {
  const i = list.findIndex((r) => r.id === row.id)
  if (i >= 0) list.splice(i, 1, row)
}
const removeFrom = (list, id) => {
  const i = list.findIndex((r) => r.id === id)
  if (i >= 0) list.splice(i, 1)
}

export const medById = (id) => state.meds.find((m) => m.id === id)

// ---- Medications ----

export async function addMed(fields) {
  const sort_order = Math.max(0, ...state.meds.map((m) => m.sort_order ?? 0)) + 1
  const saved = await repo.insert('meds', { sort_order, ...fields })
  state.meds.push(saved)
  return saved
}

export async function updateMed(id, patch) {
  replaceIn(state.meds, await repo.update('meds', id, patch))
}

export const setArchived = (med, archived) => updateMed(med.id, { archived })

// The starter list, for a brand-new account.
export async function addStarterMeds() {
  for (const m of starterMeds()) {
    const saved = await addMed(m)
    if (saved.name === 'Acetaminophen') await logDose(hospitalDose(saved.id))
    if (saved.name === 'Ondansetron ODT') {
      state.adjustments.push(await repo.insert('adjustments', { med_id: saved.id, kind: 'correction', ...ZOFRAN_COUNT }))
    }
  }
}

// ---- Dose logs ----
// Pill counts are worked out from these, so adding or deleting a log moves the count.

export async function logDose(row) {
  const saved = await repo.insert('logs', { note: null, from_bottle: true, slot: null, slot_date: null, ...row })
  state.logs.push(saved)
  return saved
}

export async function updateLog(id, patch) {
  replaceIn(state.logs, await repo.update('logs', id, patch))
}

export async function removeLog(id) {
  await repo.remove('logs', id)
  removeFrom(state.logs, id)
}

// ---- Count adjustments: corrections and refills ----

// "Fix count": the bottle has exactly `count` pills right now.
export async function correctCount(med, count, note = null) {
  const saved = await repo.insert('adjustments', { med_id: med.id, kind: 'correction', quantity: count, at: new Date().toISOString(), note })
  state.adjustments.push(saved)
}

// A refill adds pills and uses up a refill. `refillsAfter` is what's left on the
// prescription (one fewer, or the count on a new prescription). Before and after are
// both saved so deleting the refill from history can put the refill count back.
export async function refill(staleMed, quantity, refillsAfter, at = new Date(), note = null) {
  const med = medById(staleMed.id) ?? staleMed // pick up a change from another device
  const saved = await repo.insert('adjustments', {
    med_id: med.id,
    kind: 'refill',
    quantity,
    at: new Date(at).toISOString(),
    refills_before: med.refills_remaining,
    refills_after: refillsAfter,
    note,
  })
  state.adjustments.push(saved)
  await updateMed(med.id, { refills_remaining: refillsAfter })
}

export async function updateAdjustment(id, patch) {
  replaceIn(state.adjustments, await repo.update('adjustments', id, patch))
}

export async function removeAdjustment(adj) {
  await repo.remove('adjustments', adj.id)
  removeFrom(state.adjustments, adj.id)
  // Undo a refill's effect on refills remaining (as a difference, so later refills stay right).
  const med = medById(adj.med_id)
  if (adj.kind === 'refill' && med && adj.refills_before != null) {
    await updateMed(med.id, { refills_remaining: Math.max(0, med.refills_remaining + (adj.refills_before - adj.refills_after)) })
  }
}

// ---- Settings ----

export async function saveSettings(settings) {
  state.settings = await repo.saveSettings({ ...settings })
}
