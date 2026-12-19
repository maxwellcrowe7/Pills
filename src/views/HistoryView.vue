<script setup>
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import Sheet from '../components/Sheet.vue'
import DoseSheet from '../components/DoseSheet.vue'
import AdjustmentSheet from '../components/AdjustmentSheet.vue'
import { state, medById } from '../data/store.js'
import { displayName, plural } from '../domain/meds.js'
import { slotLabel } from '../domain/slots.js'
import { dayKey, formatTime, relativeDay, addDays } from '../domain/dates.js'
import { clock } from '../lib/clock.js'

// Everything that happened, newest first, grouped by day: doses, refills, count fixes.
// Tap any entry to change or delete it.
const route = useRoute()
const router = useRouter()
const filter = ref(route.query.med ?? '')
watch(filter, (v) => router.replace({ query: v ? { med: v } : {} }))
watch(
  () => route.query.med,
  (v) => (filter.value = v ?? ''),
)

const PAGE_DAYS = 14
const daysShown = ref(PAGE_DAYS)

const medsForFilter = computed(() => [...state.meds].sort((a, b) => Number(a.archived) - Number(b.archived) || (a.sort_order ?? 0) - (b.sort_order ?? 0)))

const entries = computed(() => {
  const keep = (id) => !filter.value || id === filter.value
  const out = [
    ...state.logs.filter((l) => keep(l.med_id)).map((l) => ({ type: 'dose', id: l.id, at: new Date(l.taken_at), row: l })),
    ...state.adjustments.filter((a) => keep(a.med_id)).map((a) => ({ type: a.kind, id: a.id, at: new Date(a.at), row: a })),
  ]
  return out.filter((e) => medById(e.row.med_id)).sort((a, b) => b.at - a.at)
})

const oldestShown = computed(() => addDays(clock.today, -(daysShown.value - 1)))
const groups = computed(() => {
  const map = new Map()
  for (const e of entries.value) {
    const key = dayKey(e.at)
    if (key < oldestShown.value) continue
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(e)
  }
  return [...map.entries()].map(([day, items]) => ({ day, items }))
})
const hasOlder = computed(() => entries.value.some((e) => dayKey(e.at) < oldestShown.value))

const doseSheet = ref(null) // { med, log? , defaults? }
const adjSheet = ref(null)
const picking = ref(false)
const pickMed = ref('')

function open(e) {
  const med = medById(e.row.med_id)
  if (e.type === 'dose') doseSheet.value = { med, log: e.row }
  else adjSheet.value = { med, adj: e.row }
}

function startPastDose() {
  pickMed.value = filter.value || state.meds.find((m) => !m.archived)?.id || ''
  picking.value = true
}
function pickNext() {
  const med = medById(pickMed.value)
  if (!med) return
  picking.value = false
  const t = new Date()
  t.setDate(t.getDate() - 1)
  doseSheet.value = { med, defaults: { taken_at: t } }
}

function describe(e) {
  const r = e.row
  if (e.type === 'dose') return `${plural(r.pills, 'pill')}${r.slot ? ` · ${slotLabel(r.slot)}${r.slot_date !== dayKey(e.at) ? ` (${relativeDay(r.slot_date, clock.today).toLowerCase()})` : ''}` : ''}`
  if (e.type === 'refill') return `Refill +${plural(r.quantity, 'pill')}`
  return `Count fixed to ${plural(r.quantity, 'pill')}`
}
</script>

<template>
  <main class="page">
    <header class="page-head">
      <h1 class="page-title">History</h1>
    </header>

    <div class="tools">
      <select v-model="filter" class="input filter" aria-label="Filter by medication" data-test="history-filter">
        <option value="">All meds</option>
        <option v-for="m in medsForFilter" :key="m.id" :value="m.id">{{ displayName(m) }}{{ m.archived ? ' (archived)' : '' }}</option>
      </select>
      <button class="btn add-past" data-test="log-past" :disabled="!state.meds.length" @click="startPastDose"><Icon name="plus" />Past dose</button>
    </div>

    <p v-if="!groups.length" class="empty">Nothing logged{{ filter ? ' for this medication' : '' }} in the last {{ daysShown }} days.</p>

    <section v-for="g in groups" :key="g.day" class="day">
      <h2 class="section-head"><span>{{ relativeDay(g.day, clock.today) }}</span><span class="aside">{{ g.items.length }}</span></h2>
      <ul class="rows">
        <li v-for="e in g.items" :key="e.type + e.id">
          <button class="entry" :data-type="e.type" data-test="history-entry" @click="open(e)">
            <span class="time">{{ formatTime(e.at) }}</span>
            <span class="what">
              <span class="med">{{ displayName(medById(e.row.med_id)) }}</span>
              <span class="detail">{{ describe(e) }}</span>
              <span v-if="e.row.note" class="note">{{ e.row.note }}</span>
            </span>
            <span v-if="e.type === 'refill'" class="tag ok">Refill</span>
            <span v-else-if="e.type === 'correction'" class="tag">Count</span>
            <span v-else-if="e.row.from_bottle === false" class="tag accent">Not from bottle</span>
            <Icon name="right" class="chev" />
          </button>
        </li>
      </ul>
    </section>

    <button v-if="hasOlder" class="btn wide older" data-test="show-older" @click="daysShown += PAGE_DAYS">Show older</button>

    <Sheet v-if="picking" title="Log a past dose" @close="picking = false">
      <label class="field">
        <span class="label">Medication</span>
        <select v-model="pickMed" class="input" data-test="pick-med">
          <option v-for="m in medsForFilter" :key="m.id" :value="m.id">{{ displayName(m) }}{{ m.archived ? ' (archived)' : '' }}</option>
        </select>
      </label>
      <p class="help">To tick off a scheduled slot on a past day, use the arrows on Today instead.</p>
      <template #actions>
        <button class="btn" @click="picking = false">Cancel</button>
        <button class="btn primary" :disabled="!pickMed" data-test="pick-next" @click="pickNext">Next</button>
      </template>
    </Sheet>
    <DoseSheet v-if="doseSheet" :key="doseSheet.log?.id ?? 'new'" :med="doseSheet.med" :log="doseSheet.log" :defaults="doseSheet.defaults" @close="doseSheet = null" />
    <AdjustmentSheet v-if="adjSheet" :med="adjSheet.med" :adj="adjSheet.adj" @close="adjSheet = null" />
  </main>
</template>

<style scoped>
.tools {
  display: flex;
  gap: 8px;
  margin-bottom: 4px;
}
.filter {
  flex: 1;
}
.add-past {
  flex: none;
  min-height: 42px;
}
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.entry {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 54px;
  padding: 8px 0;
  border: none;
  border-bottom: 1px solid var(--border);
  background: none;
  text-align: left;
}
.time {
  flex: none;
  width: 68px;
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}
.what {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}
.med {
  font-weight: 600;
  overflow-wrap: anywhere;
}
.detail,
.note {
  font-size: 0.82rem;
  color: var(--muted);
  overflow-wrap: anywhere;
}
.note {
  font-style: italic;
}
.chev {
  width: 16px;
  height: 16px;
  color: var(--faint);
}
.older {
  margin-top: 16px;
}
</style>
