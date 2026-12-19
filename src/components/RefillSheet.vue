<script setup>
import { ref, computed } from 'vue'
import Sheet from './Sheet.vue'
import Icon from './Icon.vue'
import { state, refill } from '../data/store.js'
import { usualFill } from '../domain/inventory.js'
import { displayName, plural } from '../domain/meds.js'
import { toLocalInput, fromLocalInput } from '../domain/dates.js'
import { showToast } from '../lib/toast.js'

// Refills left: "Refill with the same quantity (X pills)?" — Yes, or another amount.
// No refills left: warn first, then ask the quantity and how many refills the new
// prescription has.
const props = defineProps({ med: { type: Object, required: true } })
const emit = defineEmits(['close'])

const hasRefills = props.med.refills_remaining > 0
const usual = usualFill(props.med, state.adjustments)
// 'confirm-new' (no refills: did the doctor approve one?) → 'form'
const step = ref(hasRefills ? 'form' : 'confirm-new')
const other = ref(false) // entering a different quantity
const qty = ref(usual || null)
const newRefills = ref(0)
const when = ref(toLocalInput(new Date()))
const busy = ref(false)

const valid = computed(() => Number(qty.value) > 0 && when.value && (hasRefills || Number(newRefills.value) >= 0))

async function save(quantity) {
  busy.value = true
  const after = hasRefills ? props.med.refills_remaining - 1 : Math.max(0, Math.floor(Number(newRefills.value) || 0))
  try {
    await refill(props.med, Number(quantity), after, fromLocalInput(when.value))
    showToast(`Added ${plural(quantity, 'pill')} to ${displayName(props.med)}.${after === 0 ? ' No refills left.' : ''}`)
    emit('close')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Sheet :title="`Refill ${displayName(med)}`" @close="emit('close')">
    <template v-if="step === 'confirm-new'">
      <div class="callout caution" data-test="no-refills-warning">
        <Icon name="warning" />
        <span>This prescription has no refills on file. Did your doctor approve a new one?</span>
      </div>
    </template>

    <template v-else>
      <p v-if="hasRefills && !other" class="question" data-test="same-qty-question">
        Refill with the same quantity ({{ plural(usual, 'pill') }})?
      </p>
      <p class="help refills-line">
        {{ hasRefills ? `${plural(med.refills_remaining, 'refill')} left. This uses one.` : 'New prescription.' }}
      </p>

      <label v-if="!hasRefills || other" class="field">
        <span class="label">Pills picked up</span>
        <input v-model.number="qty" type="number" min="1" step="1" inputmode="numeric" class="input" data-test="refill-qty" />
      </label>
      <label v-if="!hasRefills" class="field">
        <span class="label">Refills on the new prescription</span>
        <input v-model.number="newRefills" type="number" min="0" step="1" inputmode="numeric" class="input" data-test="refill-new-refills" />
        <span class="help">Optional. Leave at 0 if there are none.</span>
      </label>
      <label class="field">
        <span class="label">Picked up</span>
        <input v-model="when" type="datetime-local" class="input" data-test="refill-time" />
      </label>
    </template>

    <template #actions>
      <template v-if="step === 'confirm-new'">
        <button class="btn" data-test="refill-cancel" @click="emit('close')">Cancel</button>
        <button class="btn primary" data-test="refill-confirm-new" @click="step = 'form'; qty = usual || null">Yes, new one</button>
      </template>
      <template v-else-if="hasRefills && !other">
        <button class="btn" data-test="refill-other" @click="other = true">Different amount</button>
        <button class="btn primary" :disabled="busy || !(usual > 0)" data-test="refill-yes" @click="save(usual)">Yes, add {{ usual }}</button>
      </template>
      <template v-else>
        <button class="btn" @click="emit('close')">Cancel</button>
        <button class="btn primary" :disabled="busy || !valid" data-test="refill-save" @click="save(qty)">Save refill</button>
      </template>
    </template>
  </Sheet>
</template>

<style scoped>
.question {
  font-size: 1.02rem;
  font-weight: 600;
  margin-bottom: 4px;
}
.refills-line {
  margin-bottom: 16px;
}
</style>
