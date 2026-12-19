<script setup>
import { ref, computed } from 'vue'
import Sheet from './Sheet.vue'
import Icon from './Icon.vue'
import { state, logDose, updateLog, removeLog } from '../data/store.js'
import { doseWarnings } from '../domain/safety.js'
import { displayName } from '../domain/meds.js'
import { slotLabel } from '../domain/slots.js'
import { toLocalInput, fromLocalInput, formatDay } from '../domain/dates.js'
import { clock } from '../lib/clock.js'
import { showToast } from '../lib/toast.js'

// Log a new dose, or edit/delete one. The time is always editable (for backfilling).
// Safety warnings update as the time and pills change; they never block saving.
const props = defineProps({
  med: { type: Object, required: true },
  log: { type: Object, default: null }, // editing this one
  // For a new dose: { taken_at, slot, slot_date }
  defaults: { type: Object, default: () => ({}) },
})
const emit = defineEmits(['close'])

const editing = computed(() => Boolean(props.log))
const src = props.log ?? props.defaults
const when = ref(toLocalInput(src.taken_at ?? new Date()))
const pills = ref(Number(props.log?.pills ?? props.med.pills_per_dose))
const fromBottle = ref(props.log ? props.log.from_bottle !== false : true)
const note = ref(props.log?.note ?? '')
const busy = ref(false)
const slot = src.slot ?? null
const slotDate = src.slot_date ?? null

const validWhen = computed(() => when.value && !Number.isNaN(+fromLocalInput(when.value)))
const valid = computed(() => validWhen.value && pills.value > 0)
const warnings = computed(() =>
  validWhen.value && pills.value > 0 ? doseWarnings(props.med, state.logs, fromLocalInput(when.value), Number(pills.value), props.log?.id, clock.now) : [],
)
const level = computed(() => (warnings.value.some((w) => w.level === 'danger') ? 'danger' : warnings.value.length ? 'caution' : ''))
const saveLabel = computed(() => (level.value ? (editing.value ? 'Save anyway' : 'Log anyway') : editing.value ? 'Save' : 'Log dose'))

async function save() {
  if (!valid.value) return
  busy.value = true
  const row = {
    taken_at: fromLocalInput(when.value).toISOString(),
    pills: Number(pills.value),
    from_bottle: fromBottle.value,
    note: note.value.trim() || null,
  }
  try {
    if (editing.value) await updateLog(props.log.id, row)
    else await logDose({ med_id: props.med.id, slot, slot_date: slotDate, ...row })
    emit('close')
  } finally {
    busy.value = false
  }
}

async function remove() {
  busy.value = true
  const back = props.log.from_bottle !== false ? ` ${+props.log.pills} back in the bottle.` : ''
  try {
    await removeLog(props.log.id)
    showToast(`Dose deleted.${back}`)
    emit('close')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Sheet :title="editing ? 'Edit dose' : 'Log a dose'" @close="emit('close')">
    <div class="med">
      <div class="name">{{ displayName(med) }}<span v-if="med.common_name && med.common_name !== med.name" class="sub"> · {{ med.name }}</span></div>
      <div v-if="med.purpose" class="purpose">{{ med.purpose }}</div>
      <div v-if="slot" class="for"><Icon name="calendar" />{{ slotLabel(slot) }} dose for {{ formatDay(slotDate) }}</div>
    </div>

    <label class="field">
      <span class="label">Time taken</span>
      <input v-model="when" type="datetime-local" class="input" data-test="dose-time" />
    </label>

    <div class="row-2 pills-row">
      <label class="field">
        <span class="label">Pills</span>
        <input v-model.number="pills" type="number" min="0.25" step="0.25" inputmode="decimal" class="input" data-test="dose-pills" />
      </label>
      <label class="field">
        <span class="label">Source</span>
        <select v-model="fromBottle" class="input" data-test="dose-source">
          <option :value="true">My bottle</option>
          <option :value="false">Not my bottle</option>
        </select>
      </label>
    </div>
    <p v-if="!fromBottle" class="help source-help">Counts for the gap and daily max, but doesn't lower your pill count (a hospital dose, say).</p>

    <label class="field">
      <span class="label">Note</span>
      <input v-model="note" type="text" class="input" placeholder="Optional" />
    </label>

    <div v-if="warnings.length" class="warnings">
      <div v-for="(w, i) in warnings" :key="i" class="callout" :class="w.level" data-test="warning">
        <Icon name="warning" /><span>{{ w.text }}</span>
      </div>
    </div>

    <template #actions>
      <button v-if="editing" class="btn danger" :disabled="busy" data-test="delete-dose" @click="remove"><Icon name="trash" />Delete</button>
      <button class="btn" :class="level === 'danger' ? 'danger-fill' : level ? 'warn' : 'primary'" :disabled="busy || !valid" data-test="save-dose" @click="save">
        {{ saveLabel }}
      </button>
    </template>
  </Sheet>
</template>

<style scoped>
.med {
  margin-bottom: 16px;
}
.name {
  font-weight: 700;
  font-size: 1.02rem;
}
.sub {
  font-weight: 500;
  color: var(--muted);
}
.purpose {
  margin-top: 2px;
  color: var(--muted);
  font-size: 0.9rem;
}
.for {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  font-size: 0.85rem;
  color: var(--accent);
  font-weight: 500;
}
.for svg {
  width: 15px;
  height: 15px;
}
.pills-row {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
}
.source-help {
  margin: -8px 0 14px;
}
.warnings {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 8px;
}
</style>
