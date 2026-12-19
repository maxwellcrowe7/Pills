<script setup>
import { ref } from 'vue'
import Sheet from './Sheet.vue'
import { state, correctCount } from '../data/store.js'
import { remainingPills } from '../domain/inventory.js'
import { displayName, plural } from '../domain/meds.js'
import { showToast } from '../lib/toast.js'

// For corrections only (dropped a pill, miscounted), not refills.
const props = defineProps({ med: { type: Object, required: true } })
const emit = defineEmits(['close'])

const current = remainingPills(props.med, state.logs, state.adjustments)
const count = ref(current)
const note = ref('')
const busy = ref(false)

async function save() {
  if (!(Number(count.value) >= 0)) return
  busy.value = true
  try {
    await correctCount(props.med, Number(count.value), note.value.trim() || null)
    showToast(`${displayName(props.med)} count set to ${plural(count.value, 'pill')}.`)
    emit('close')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Sheet :title="`Fix count: ${displayName(med)}`" @close="emit('close')">
    <p class="help intro">The app thinks there are <b>{{ plural(current, 'pill') }}</b>. Count the bottle and type the real number. For picking up more, use Refill instead.</p>
    <label class="field">
      <span class="label">Pills in the bottle now</span>
      <input v-model.number="count" type="number" min="0" step="0.5" inputmode="decimal" class="input" data-test="fix-count" />
    </label>
    <label class="field">
      <span class="label">Reason</span>
      <input v-model="note" type="text" class="input" placeholder="Optional, e.g. dropped one" />
    </label>
    <template #actions>
      <button class="btn" @click="emit('close')">Cancel</button>
      <button class="btn primary" :disabled="busy || !(count >= 0) || count === ''" data-test="fix-save" @click="save">Save count</button>
    </template>
  </Sheet>
</template>

<style scoped>
.intro {
  margin-bottom: 14px;
  font-size: 0.88rem;
}
</style>
