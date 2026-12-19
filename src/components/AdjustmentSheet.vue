<script setup>
import { ref, computed } from 'vue'
import Sheet from './Sheet.vue'
import Icon from './Icon.vue'
import { updateAdjustment, removeAdjustment } from '../data/store.js'
import { displayName } from '../domain/meds.js'
import { toLocalInput, fromLocalInput } from '../domain/dates.js'
import { showToast } from '../lib/toast.js'

// Edit or delete a refill or a count correction from history.
const props = defineProps({ adj: { type: Object, required: true }, med: { type: Object, required: true } })
const emit = defineEmits(['close'])

const isRefill = props.adj.kind === 'refill'
const when = ref(toLocalInput(props.adj.at))
const qty = ref(Number(props.adj.quantity))
const note = ref(props.adj.note ?? '')
const busy = ref(false)
const valid = computed(() => when.value && Number(qty.value) >= (isRefill ? 1 : 0))

async function save() {
  busy.value = true
  try {
    await updateAdjustment(props.adj.id, { at: fromLocalInput(when.value).toISOString(), quantity: Number(qty.value), note: note.value.trim() || null })
    emit('close')
  } finally {
    busy.value = false
  }
}

async function remove() {
  busy.value = true
  try {
    await removeAdjustment(props.adj)
    showToast(isRefill ? 'Refill deleted. Pills and refill count put back.' : 'Count correction deleted.')
    emit('close')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Sheet :title="`${isRefill ? 'Refill' : 'Count fix'}: ${displayName(med)}`" @close="emit('close')">
    <label class="field">
      <span class="label">{{ isRefill ? 'Picked up' : 'Counted at' }}</span>
      <input v-model="when" type="datetime-local" class="input" data-test="adj-time" />
    </label>
    <label class="field">
      <span class="label">{{ isRefill ? 'Pills added' : 'Pills counted' }}</span>
      <input v-model.number="qty" type="number" min="0" step="1" inputmode="numeric" class="input" data-test="adj-qty" />
    </label>
    <label class="field">
      <span class="label">Note</span>
      <input v-model="note" type="text" class="input" placeholder="Optional" />
    </label>
    <p v-if="isRefill && adj.refills_before != null" class="help">Refills on file went from {{ adj.refills_before }} to {{ adj.refills_after }}.</p>
    <template #actions>
      <button class="btn danger" :disabled="busy" data-test="adj-delete" @click="remove"><Icon name="trash" />Delete</button>
      <button class="btn primary" :disabled="busy || !valid" data-test="adj-save" @click="save">Save</button>
    </template>
  </Sheet>
</template>
