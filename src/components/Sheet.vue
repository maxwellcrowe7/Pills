<script setup>
import { onMounted, onBeforeUnmount } from 'vue'
import Icon from './Icon.vue'

// A bottom sheet on phones, a centered dialog on wider screens. Closes on the ×,
// a tap outside, or Escape. Scrolling the page behind it is locked while it's open.
defineProps({ title: { type: String, default: '' } })
const emit = defineEmits(['close'])

const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(() => {
  document.documentElement.classList.add('sheet-open')
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  document.documentElement.classList.remove('sheet-open')
  document.removeEventListener('keydown', onKey)
})
</script>

<template>
  <Teleport to="body">
    <div class="backdrop" @click.self="emit('close')">
      <section class="sheet" role="dialog" aria-modal="true" :aria-label="title">
        <header class="sheet-head">
          <h2>{{ title }}</h2>
          <button class="icon-btn close" aria-label="Close" @click="emit('close')"><Icon name="close" /></button>
        </header>
        <div class="sheet-body">
          <slot />
        </div>
        <footer v-if="$slots.actions" class="sheet-actions">
          <slot name="actions" />
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<style>
html.sheet-open,
html.sheet-open body {
  overflow: hidden;
}
</style>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgb(0 0 0 / 0.35);
}
.sheet {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 560px;
  max-height: calc(100dvh - env(safe-area-inset-top) - 24px);
  border-radius: 16px 16px 0 0;
  background: var(--surface);
  box-shadow: var(--shadow);
}
@media (min-width: 640px) {
  .backdrop {
    align-items: center;
  }
  .sheet {
    max-width: 480px;
    border-radius: 16px;
  }
}
.sheet-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 8px 4px 18px;
}
.sheet-head h2 {
  flex: 1;
  min-width: 0;
  font-size: 1.1rem;
  font-weight: 700;
  overflow-wrap: anywhere;
}
.close {
  color: var(--muted);
}
.sheet-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 8px 18px 6px;
}
.sheet-actions {
  display: flex;
  gap: 10px;
  padding: 10px 18px calc(14px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--border);
}
.sheet-actions > :deep(*) {
  flex: 1;
}
</style>
