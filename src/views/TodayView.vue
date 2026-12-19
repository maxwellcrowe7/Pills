<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import Check from '../components/Check.vue'
import DoseSheet from '../components/DoseSheet.vue'
import { state, logDose, removeLog, addStarterMeds } from '../data/store.js'
import { daySchedule, asNeededFor } from '../domain/schedule.js'
import { lowSupplyWarnings, remainingPills } from '../domain/inventory.js'
import { nextDoseInfo, doseWarnings } from '../domain/safety.js'
import { displayName, plural } from '../domain/meds.js'
import { addDays, relativeDay, formatDay, formatTime, formatMoment, atTime, daysBetween, dayKey } from '../domain/dates.js'
import { clock } from '../lib/clock.js'
import { showToast } from '../lib/toast.js'

const router = useRouter()

// The day on screen. Follows the real date while you're on today.
const day = ref(clock.today)
watch(
  () => clock.today,
  (now, before) => {
    if (day.value === before) day.value = now
  },
)
const isToday = computed(() => day.value === clock.today)
const isPast = computed(() => day.value < clock.today)

const schedule = computed(() => daySchedule({ meds: state.meds, logs: state.logs, settings: state.settings, day: day.value, now: clock.now }))
const asNeeded = computed(() => asNeededFor(state.meds, day.value))
const lowWarnings = computed(() =>
  lowSupplyWarnings({ meds: state.meds, logs: state.logs, adjustments: state.adjustments, settings: state.settings, today: clock.today, now: clock.now }),
)
const doneCount = computed(() => schedule.value.reduce((n, s) => n + s.items.filter((i) => i.log).length, 0))
const totalCount = computed(() => schedule.value.reduce((n, s) => n + s.items.length, 0))
const noMeds = computed(() => state.meds.length === 0)

// Doses taken on this day for an as-needed med.
const prnToday = (med) =>
  state.logs
    .filter((l) => l.med_id === med.id && dayKey(new Date(l.taken_at)) === day.value)
    .sort((a, b) => new Date(a.taken_at) - new Date(b.taken_at))

const sheet = ref(null) // { med, log?, defaults? }

// Taps that are still saving, so a quick double-tap can't log two doses (the safety
// check can't see the first dose until it's saved).
const pending = reactive(new Set())
async function once(key, fn) {
  if (pending.has(key)) return
  pending.add(key)
  try {
    await fn()
  } finally {
    pending.delete(key)
  }
}

function stepDay(n) {
  day.value = addDays(day.value, n)
}

const statusText = { due: 'Due', overdue: 'Overdue', upcoming: '' }

// Checking a box on today logs it right now, unless there's a safety warning to
// confirm first. On any other day it opens the sheet with that slot's time.
const toggle = (slot, item) => once(`${item.med.id}:${slot.key}`, () => toggleNow(slot, item))
async function toggleNow(slot, item) {
  if (item.log) {
    const old = { ...item.log }
    const before = pillsLeft(item.med)
    await removeLog(old.id)
    const back = pillsLeft(item.med) - before // 0 if a later Fix count already set the count
    const { id, created_at, user_id, ...row } = old
    showToast(`Unchecked ${displayName(item.med)}.${back > 0 ? ` ${plural(back, 'pill')} back in the bottle.` : ''}`, 'Undo', () => logDose(row))
    return
  }
  const defaults = { slot: slot.key, slot_date: day.value }
  if (!isToday.value) {
    sheet.value = { med: item.med, defaults: { ...defaults, taken_at: atTime(day.value, slot.time) } }
    return
  }
  const now = new Date()
  if (doseWarnings(item.med, state.logs, now, Number(item.med.pills_per_dose), null, now).length) {
    sheet.value = { med: item.med, defaults: { ...defaults, taken_at: now } }
    return
  }
  const saved = await logDose({ med_id: item.med.id, taken_at: now.toISOString(), pills: item.med.pills_per_dose, ...defaults })
  showToast(`Logged ${displayName(item.med)} at ${formatTime(now)}.`, 'Change time', () => (sheet.value = { med: item.med, log: saved }))
}

// "Took one" for an as-needed med: same rule as a checkbox, no slot.
const tookOne = (med) => once(med.id, () => tookOneNow(med))
async function tookOneNow(med) {
  const now = new Date()
  if (!isToday.value) {
    const t = atTime(day.value, `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`)
    sheet.value = { med, defaults: { taken_at: t } }
    return
  }
  if (doseWarnings(med, state.logs, now, Number(med.pills_per_dose), null, now).length) {
    sheet.value = { med, defaults: { taken_at: now } }
    return
  }
  const saved = await logDose({ med_id: med.id, taken_at: now.toISOString(), pills: med.pills_per_dose })
  showToast(`Logged ${displayName(med)} at ${formatTime(now)}.`, 'Change time', () => (sheet.value = { med, log: saved }))
}

// Two lines so nothing wraps mid-sentence on a phone: when it's OK next, and the last dose.
function prnLine(med) {
  const info = nextDoseInfo(med, state.logs, clock.now)
  if (!info.last) return { text: 'OK to take now', last: 'Not taken yet', ok: true }
  const last = `Last taken ${formatMoment(info.last, clock.today)}`
  if (info.okNow) return { text: 'OK to take now', last, ok: true }
  return { text: `Next OK at ${formatMoment(info.nextOk, clock.today)}`, last, ok: false }
}

const pillsLeft = (med) => remainingPills(med, state.logs, state.adjustments)

const starting = ref(false)
async function addStarters() {
  starting.value = true
  try {
    await addStarterMeds()
  } finally {
    starting.value = false
  }
}
</script>

<template>
  <main class="page">
    <header class="page-head">
      <div class="titles">
        <h1 class="page-title">{{ relativeDay(day, clock.today) }}</h1>
        <p class="date">{{ isToday ? formatDay(day) : `${Math.abs(daysBetween(clock.today, day))} day${Math.abs(daysBetween(clock.today, day)) === 1 ? '' : 's'} ${isPast ? 'ago' : 'ahead'}` }}</p>
      </div>
      <button v-if="!isToday" class="btn small today-btn" data-test="go-today" @click="day = clock.today">Today</button>
      <button class="icon-btn" aria-label="Previous day" data-test="prev-day" @click="stepDay(-1)"><Icon name="left" /></button>
      <button class="icon-btn" aria-label="Next day" data-test="next-day" @click="stepDay(1)"><Icon name="right" /></button>
    </header>

    <div v-if="lowWarnings.length" class="banners">
      <button
        v-for="w in lowWarnings"
        :key="w.med.id"
        class="banner"
        :class="w.refills ? 'caution' : 'danger'"
        data-test="low-banner"
        @click="router.push('/meds')"
      >
        <Icon name="warning" />
        <span>{{ w.message }}</span>
      </button>
    </div>

    <div v-if="!isToday" class="callout info backfill" data-test="backfill-note">
      <Icon name="clock" />
      <span>{{ isPast ? 'Logging for a past day. Checking a box asks for the time you took it.' : 'This day is in the future.' }}</span>
    </div>

    <section v-if="noMeds" class="empty-state">
      <Icon name="pill" />
      <h2>No medications yet</h2>
      <p class="muted">Add your first one, or load the post-surgery list (acetaminophen, aspirin, meloxicam, sennosides, ondansetron, oxycodone).</p>
      <button class="btn primary wide" data-test="add-starters" :disabled="starting" @click="addStarters">{{ starting ? 'Adding…' : 'Add my post-surgery meds' }}</button>
      <button class="btn wide" data-test="add-first" @click="router.push('/meds/new')"><Icon name="plus" />Add a medication</button>
    </section>

    <template v-else>
      <p v-if="totalCount" class="progress" data-test="progress">{{ doneCount }} of {{ totalCount }} scheduled doses taken</p>

      <section v-for="slot in schedule" :key="slot.key" class="slot" :data-slot="slot.key">
        <h2 class="section-head">
          <span>{{ slot.label }}</span><span class="aside">{{ formatTime(slot.at) }}</span>
        </h2>
        <ul class="rows">
          <li v-for="item in slot.items" :key="item.med.id" class="row" :class="{ done: item.log }" data-test="dose-row">
            <Check :disabled="pending.has(`${item.med.id}:${slot.key}`)" :checked="Boolean(item.log)" :status="item.status" :label="`${displayName(item.med)}, ${slot.label}`" @toggle="toggle(slot, item)" />
            <div class="body">
              <div class="name">
                <span class="name-text">{{ displayName(item.med) }}</span>
                <span class="dose">{{ plural(item.med.pills_per_dose, 'pill') }}<template v-if="item.med.strength"> · {{ item.med.strength }}</template></span>
              </div>
              <div v-if="item.med.purpose" class="purpose">{{ item.med.purpose }}</div>
            </div>
            <button v-if="item.log" class="taken" data-test="edit-taken" @click="sheet = { med: item.med, log: item.log }">
              {{ formatMoment(item.log.taken_at, day) }}
            </button>
            <span v-else-if="statusText[item.status]" class="tag" :class="item.status === 'overdue' ? 'late' : 'due'">{{ isPast ? 'Missed' : statusText[item.status] }}</span>
          </li>
        </ul>
      </section>

      <p v-if="!schedule.length && !asNeeded.length" class="empty">Nothing scheduled this day.</p>

      <section v-if="asNeeded.length" class="slot">
        <h2 class="section-head"><span>As needed</span></h2>
        <ul class="rows">
          <li v-for="med in asNeeded" :key="med.id" class="row prn" data-test="prn-row">
            <div class="body">
              <div class="name">
                <span class="name-text">{{ displayName(med) }}</span>
                <span class="dose">{{ plural(med.pills_per_dose, 'pill') }}<template v-if="med.strength"> · {{ med.strength }}</template></span>
              </div>
              <div v-if="med.purpose" class="purpose">{{ med.purpose }}</div>
              <div class="prn-line" :class="{ wait: !prnLine(med).ok }" data-test="prn-line">{{ prnLine(med).text }}</div>
              <div class="prn-last">{{ prnLine(med).last }}</div>
              <div class="prn-meta">
                <span>{{ plural(pillsLeft(med), 'pill') }} left</span>
                <template v-for="l in prnToday(med)" :key="l.id">
                  <button class="taken small" data-test="prn-log" @click="sheet = { med, log: l }">{{ formatTime(l.taken_at) }}</button>
                </template>
              </div>
            </div>
            <button class="btn small took" :class="{ primary: prnLine(med).ok }" :disabled="pending.has(med.id)" data-test="took-one" @click="tookOne(med)">Took one</button>
          </li>
        </ul>
      </section>
    </template>

    <DoseSheet v-if="sheet" :key="sheet.log?.id ?? sheet.med.id" :med="sheet.med" :log="sheet.log" :defaults="sheet.defaults" @close="sheet = null" />
  </main>
</template>

<style scoped>
.titles {
  flex: 1;
  min-width: 0;
}
.date {
  font-size: 0.88rem;
  color: var(--muted);
}
.today-btn {
  margin-right: 2px;
}
.banners {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 6px 0 4px;
}
.banner {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 12px 14px;
  border: none;
  border-radius: 12px;
  text-align: left;
  font-weight: 600;
  font-size: 0.95rem;
  line-height: 1.35;
}
.banner svg {
  width: 20px;
  height: 20px;
  margin-top: 0;
}
.banner.caution {
  background: var(--due-soft);
  color: var(--due);
}
.banner.danger {
  background: var(--late-soft);
  color: var(--late);
}
.backfill {
  margin: 6px 0 2px;
}
.progress {
  margin-top: 6px;
  font-size: 0.85rem;
  color: var(--muted);
}
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 58px;
  padding: 8px 0;
  border-bottom: 1px solid var(--border);
}
.body {
  flex: 1;
  min-width: 0;
}
.name {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 8px;
}
.name-text {
  font-weight: 600;
  overflow-wrap: anywhere;
}
.dose {
  font-size: 0.82rem;
  color: var(--muted);
}
.purpose {
  font-size: 0.84rem;
  color: var(--muted);
  overflow-wrap: anywhere;
}
.row.done .name-text {
  color: var(--muted);
}
.taken {
  flex: none;
  height: 28px;
  padding: 0 9px;
  border: none;
  border-radius: 7px;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 0.8rem;
  font-weight: 600;
  white-space: nowrap;
}
.taken.small {
  height: 24px;
  padding: 0 7px;
  font-size: 0.75rem;
}
.prn {
  align-items: center;
  padding: 12px 0;
}
.prn-line {
  margin-top: 4px;
  font-size: 0.84rem;
  font-weight: 500;
  color: var(--ok);
}
.prn-line.wait {
  color: var(--due);
}
.prn-last {
  font-size: 0.84rem;
  color: var(--text);
  opacity: 0.75;
}
.prn-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  font-size: 0.8rem;
  color: var(--muted);
}
.took {
  flex: none;
}
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 36px 8px;
  text-align: center;
}
.empty-state > svg {
  width: 40px;
  height: 40px;
  color: var(--accent);
}
.empty-state h2 {
  font-size: 1.2rem;
}
.empty-state p {
  margin-bottom: 8px;
  font-size: 0.92rem;
}
</style>
