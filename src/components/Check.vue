<script setup>
import Icon from './Icon.vue'

// The round dose checkbox. A real button (44px tap target) around a 26px circle.
defineProps({ checked: Boolean, disabled: Boolean, status: { type: String, default: '' }, label: { type: String, default: '' } })
defineEmits(['toggle'])
</script>

<template>
  <button class="check" :class="[status, { checked }]" role="checkbox" :disabled="disabled" :aria-checked="checked" :aria-label="label" @click="$emit('toggle')">
    <span class="ring"><Icon v-if="checked" name="check" /></span>
  </button>
</template>

<style scoped>
.check:disabled {
  opacity: 1;
}
.check {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin: 0 0 0 -9px;
  padding: 0;
  border: none;
  background: transparent;
}
.ring {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 2px solid var(--faint);
  border-radius: 50%;
  color: #fff;
  transition: background-color 0.12s, border-color 0.12s;
}
.due .ring {
  border-color: var(--due);
}
.overdue .ring {
  border-color: var(--late);
}
.checked .ring {
  border-color: var(--accent);
  background: var(--accent);
}
.ring svg {
  width: 16px;
  height: 16px;
  stroke-width: 3;
}
</style>
