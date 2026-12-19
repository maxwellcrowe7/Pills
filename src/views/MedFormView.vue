<script setup>
import { ref, reactive, computed, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import { state, medById, addMed, updateMed, setArchived } from '../data/store.js'
import { orderedSlots } from '../domain/slots.js'
import { endFromDays, daysFromEnd, mgPerPill } from '../domain/meds.js'
import { formatClock } from '../domain/dates.js'
import { showToast } from '../lib/toast.js'

const props = defineProps({ id: { type: String, default: null } })
const router = useRouter()
const existing = props.id ? medById(props.id) : null
const notFound = props.id && !existing

const blank = {
  name: '',
  common_name: '',
  purpose: '',
  strength: '',
  pills_per_dose: 1,
  kind: 'scheduled',
  slots: [],
  min_gap_hours: null,
  daily_max: null,
  daily_max_unit: 'pills',
  mg_per_pill: null,
  course_start: '', // blank: shows on Today for any day, so past days can be backfilled
  course_end: null,
  start_count: null,
  refills_remaining: 0,
  notes: '',
}
const f = reactive({ ...blank, ...(existing ? JSON.parse(JSON.stringify(existing)) : {}) })
for (const k of ['common_name', 'purpose', 'strength', 'notes']) f[k] = f[k] ?? ''

// Course: ongoing, a number of days, or an end date. Saved as an end date either way.
const courseMode = ref(f.course_end ? 'end' : 'ongoing')
const courseDays = ref(f.course_end && f.course_start ? daysFromEnd(f.course_start, f.course_end) : 14)
const slotsInOrder = computed(() => orderedSlots(state.settings))
const parsedMg = computed(() => mgPerPill({ strength: f.strength }))
const needsMg = computed(() => f.daily_max_unit === 'mg' && f.daily_max && !parsedMg.value)
const tried = ref(false)
const busy = ref(false)

function toggleSlot(key) {
  f.slots = f.slots.includes(key) ? f.slots.filter((s) => s !== key) : [...f.slots, key]
}

const errors = computed(() => {
  const e = {}
  if (!f.name.trim()) e.name = 'Give it a name.'
  if (!(Number(f.pills_per_dose) > 0)) e.pills_per_dose = 'Must be more than 0.'
  if (f.kind === 'scheduled' && !f.slots.length) e.slots = 'Pick at least one time slot.'
  if (f.start_count === null || f.start_count === '' || Number(f.start_count) < 0) e.start_count = 'Enter how many pills are in the bottle.'
  if (needsMg.value && !(Number(f.mg_per_pill) > 0)) e.mg_per_pill = 'Needed to turn the mg max into pills.'
  if (courseMode.value !== 'ongoing' && !f.course_start) e.course = 'Pick a start date for a fixed course.'
  if (courseMode.value === 'days' && !(Number(courseDays.value) >= 1)) e.course = 'At least 1 day.'
  if (courseMode.value === 'end' && (!f.course_end || f.course_end < f.course_start)) e.course = 'End date must be on or after the start.'
  return e
})

const numOrNull = (v) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v))
const textOrNull = (v) => v?.trim() || null

async function save() {
  tried.value = true
  if (Object.keys(errors.value).length) {
    await nextTick()
    document.querySelector('.error-text')?.closest('.field, .error-text')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    return
  }
  const row = {
    name: f.name.trim(),
    common_name: textOrNull(f.common_name),
    purpose: textOrNull(f.purpose),
    strength: textOrNull(f.strength),
    pills_per_dose: Number(f.pills_per_dose),
    kind: f.kind,
    slots: f.kind === 'scheduled' ? f.slots : [],
    min_gap_hours: numOrNull(f.min_gap_hours) || null,
    daily_max: numOrNull(f.daily_max) || null,
    daily_max_unit: f.daily_max_unit,
    mg_per_pill: needsMg.value ? Number(f.mg_per_pill) : parsedMg.value,
    course_start: f.course_start || null,
    course_end: courseMode.value === 'ongoing' ? null : courseMode.value === 'days' ? endFromDays(f.course_start, courseDays.value) : f.course_end,
    start_count: Number(f.start_count),
    refills_remaining: Math.max(0, Math.floor(Number(f.refills_remaining) || 0)),
    notes: textOrNull(f.notes),
  }
  busy.value = true
  try {
    if (existing) await updateMed(existing.id, row)
    else await addMed(row)
    router.push('/meds')
  } finally {
    busy.value = false
  }
}

async function toggleArchive() {
  const archiving = !existing.archived
  await setArchived(existing, archiving)
  showToast(archiving ? `${existing.name} archived. It's off Today; its history is kept.` : `${existing.name} restored.`)
  router.push('/meds')
}
</script>

<template>
  <main class="page">
    <header class="page-head">
      <button class="icon-btn back" aria-label="Back" data-test="form-back" @click="router.push('/meds')"><Icon name="left" /></button>
      <h1 class="page-title">{{ existing ? 'Edit medication' : 'New medication' }}</h1>
    </header>

    <p v-if="notFound" class="empty">That medication wasn't found.</p>

    <form v-else novalidate @submit.prevent="save">
      <label class="field">
        <span class="label">Name</span>
        <input v-model="f.name" class="input" placeholder="Acetaminophen" data-test="f-name" />
        <span v-if="tried && errors.name" class="error-text">{{ errors.name }}</span>
      </label>
      <label class="field">
        <span class="label">Common name</span>
        <input v-model="f.common_name" class="input" placeholder="Tylenol" data-test="f-common" />
      </label>
      <label class="field">
        <span class="label">What it's for</span>
        <input v-model="f.purpose" class="input" placeholder="Pain and fever relief" maxlength="90" data-test="f-purpose" />
        <span class="help">One short line, shown under the name.</span>
      </label>

      <div class="row-2">
        <label class="field">
          <span class="label">Strength per pill</span>
          <input v-model="f.strength" class="input" placeholder="500 mg" data-test="f-strength" />
        </label>
        <label class="field">
          <span class="label">Pills per dose</span>
          <input v-model.number="f.pills_per_dose" type="number" min="0.25" step="0.25" inputmode="decimal" class="input" data-test="f-ppd" />
          <span v-if="tried && errors.pills_per_dose" class="error-text">{{ errors.pills_per_dose }}</span>
        </label>
      </div>

      <div class="field">
        <span class="label">Type</span>
        <div class="seg" role="radiogroup">
          <button type="button" role="radio" :aria-checked="f.kind === 'scheduled'" :class="{ on: f.kind === 'scheduled' }" data-test="f-kind-scheduled" @click="f.kind = 'scheduled'">Scheduled</button>
          <button type="button" role="radio" :aria-checked="f.kind === 'as_needed'" :class="{ on: f.kind === 'as_needed' }" data-test="f-kind-prn" @click="f.kind = 'as_needed'">As needed</button>
        </div>
      </div>

      <div v-if="f.kind === 'scheduled'" class="field">
        <span class="label">Time slots</span>
        <div class="slots">
          <button
            v-for="s in slotsInOrder"
            :key="s.key"
            type="button"
            class="slot-chip"
            :class="{ on: f.slots.includes(s.key) }"
            :aria-pressed="f.slots.includes(s.key)"
            :data-test="`f-slot-${s.key}`"
            @click="toggleSlot(s.key)"
          >
            <span class="slot-name">{{ s.label }}</span>
            <span class="slot-time">{{ formatClock(s.time) }}</span>
          </button>
        </div>
        <span v-if="tried && errors.slots" class="error-text">{{ errors.slots }}</span>
      </div>

      <div class="row-2">
        <label class="field">
          <span class="label">Minimum gap (hours)</span>
          <input v-model.number="f.min_gap_hours" type="number" min="0" step="0.5" inputmode="decimal" class="input" placeholder="None" data-test="f-gap" />
        </label>
        <div class="field">
          <span class="label">Daily max (24h)</span>
          <div class="max-row">
            <input v-model.number="f.daily_max" type="number" min="0" step="any" inputmode="decimal" class="input" placeholder="None" aria-label="Daily max amount" data-test="f-max" />
            <select v-model="f.daily_max_unit" class="input unit" aria-label="Daily max unit" data-test="f-max-unit">
              <option value="pills">pills</option>
              <option value="mg">mg</option>
            </select>
          </div>
        </div>
      </div>
      <label v-if="needsMg" class="field">
        <span class="label">mg per pill</span>
        <input v-model.number="f.mg_per_pill" type="number" min="0" step="any" inputmode="decimal" class="input" data-test="f-mg" />
        <span class="help">The strength isn't a single mg number, so type the mg that counts toward the max.</span>
        <span v-if="tried && errors.mg_per_pill" class="error-text">{{ errors.mg_per_pill }}</span>
      </label>

      <div class="field">
        <span class="label">Course</span>
        <div class="seg" role="radiogroup">
          <button v-for="m in [['ongoing', 'Ongoing'], ['days', 'Days'], ['end', 'End date']]" :key="m[0]" type="button" role="radio" :aria-checked="courseMode === m[0]" :class="{ on: courseMode === m[0] }" :data-test="`f-course-${m[0]}`" @click="courseMode = m[0]">{{ m[1] }}</button>
        </div>
      </div>
      <div class="row-2">
        <label class="field">
          <span class="label">Start date{{ courseMode === 'ongoing' ? ' (optional)' : '' }}</span>
          <input v-model="f.course_start" type="date" class="input" data-test="f-start" />
        </label>
        <label v-if="courseMode === 'days'" class="field">
          <span class="label">Number of days</span>
          <input v-model.number="courseDays" type="number" min="1" step="1" inputmode="numeric" class="input" data-test="f-days" />
        </label>
        <label v-else-if="courseMode === 'end'" class="field">
          <span class="label">Last day</span>
          <input v-model="f.course_end" type="date" class="input" data-test="f-end" />
        </label>
      </div>
      <p v-if="tried && errors.course" class="error-text course-err">{{ errors.course }}</p>
      <p v-if="courseMode !== 'ongoing'" class="help course-help">It drops off Today on its own after the last day.</p>
      <p v-else class="help course-help">It won't show on Today before the start date, so leave it blank to backfill earlier days.</p>

      <div class="row-2">
        <label class="field">
          <span class="label">Starting pill count</span>
          <input v-model.number="f.start_count" type="number" min="0" step="1" inputmode="numeric" class="input" data-test="f-count" />
          <span v-if="tried && errors.start_count" class="error-text">{{ errors.start_count }}</span>
        </label>
        <label class="field">
          <span class="label">Refills remaining</span>
          <input v-model.number="f.refills_remaining" type="number" min="0" step="1" inputmode="numeric" class="input" data-test="f-refills" />
        </label>
      </div>
      <p v-if="existing" class="help count-help">To correct today's count use Fix count on the card; the starting count is what the bottle held when you started.</p>

      <label class="field">
        <span class="label">Notes</span>
        <textarea v-model="f.notes" class="input" rows="3" placeholder="Optional, e.g. chew and swallow" data-test="f-notes"></textarea>
      </label>

      <div class="form-actions">
        <button type="submit" class="btn primary wide" :disabled="busy" data-test="f-save">{{ existing ? 'Save changes' : 'Add medication' }}</button>
        <button type="button" class="btn wide" data-test="f-cancel" @click="router.push('/meds')">Cancel</button>
        <button v-if="existing" type="button" class="btn wide danger" data-test="f-archive" @click="toggleArchive">
          <Icon :name="existing.archived ? 'restore' : 'archive'" />{{ existing.archived ? 'Restore' : 'Archive' }}
        </button>
      </div>
    </form>
  </main>
</template>

<style scoped>
.back {
  margin-left: -10px;
}
.page-title {
  font-size: 1.45rem;
}
.slots {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.slot-chip {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  height: 54px;
  min-width: 0;
  padding: 0 4px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface);
}
.slot-chip.on {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
}
.slot-name {
  font-size: 0.86rem;
  font-weight: 600;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.slot-time {
  font-size: 0.72rem;
  color: var(--muted);
  white-space: nowrap;
}
.slot-chip.on .slot-time {
  color: inherit;
  opacity: 0.8;
}
.max-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 84px;
  gap: 6px;
}
.unit {
  padding-left: 10px;
  padding-right: 26px;
  background-position: right 9px center;
}
.course-err {
  margin: -8px 0 12px;
}
.course-help,
.count-help {
  margin: -8px 0 16px;
}
.form-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 8px;
}
</style>
