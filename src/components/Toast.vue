<script setup>
import { toast, hideToast } from '../lib/toast.js'

function act() {
  const fn = toast.action
  hideToast()
  fn?.()
}
</script>

<template>
  <Transition name="toast">
    <div v-if="toast.text" :key="toast.id" class="toast" role="status">
      <span class="text">{{ toast.text }}</span>
      <button v-if="toast.action" class="act" @click="act">{{ toast.actionLabel }}</button>
    </div>
  </Transition>
</template>

<style scoped>
.toast {
  position: fixed;
  left: 50%;
  bottom: calc(var(--tabbar-h) + env(safe-area-inset-bottom) + 12px);
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 12px;
  width: max-content;
  max-width: min(520px, calc(100vw - 24px));
  min-height: 46px;
  padding: 8px 8px 8px 16px;
  border-radius: 12px;
  background: #2c2c2e;
  color: #fff;
  box-shadow: var(--shadow);
  transform: translateX(-50%);
}
.text {
  flex: 1;
  min-width: 0;
  font-size: 0.9rem;
  overflow-wrap: anywhere;
}
.act {
  flex: none;
  height: 32px;
  padding: 0 10px;
  border: none;
  border-radius: 8px;
  background: rgb(255 255 255 / 0.12);
  color: #8cbcff;
  font-weight: 600;
  white-space: nowrap;
}
.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.15s;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
}
</style>
