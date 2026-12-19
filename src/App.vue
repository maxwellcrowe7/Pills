<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import Icon from './components/Icon.vue'
import Toast from './components/Toast.vue'
import { state } from './data/store.js'

const route = useRoute()
const tabs = [
  { to: '/', label: 'Today', icon: 'today' },
  { to: '/meds', label: 'Meds', icon: 'pill' },
  { to: '/history', label: 'History', icon: 'history' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
]
const showTabs = computed(() => state.ready && route.path !== '/login')
const isActive = (to) => (to === '/' ? route.path === '/' : route.path.startsWith(to))
</script>

<template>
  <div v-if="state.error" class="error-banner" role="alert">
    <span>{{ state.error }}</span>
    <button class="icon-btn" aria-label="Dismiss" @click="state.error = ''"><Icon name="close" /></button>
  </div>
  <div v-if="state.demo && showTabs" class="demo-strip">Sample data. Changes reset when you reload.</div>

  <RouterView />

  <nav v-if="showTabs" class="tabbar" aria-label="Main">
    <RouterLink v-for="t in tabs" :key="t.to" :to="t.to" class="tab" :class="{ active: isActive(t.to) }" :data-test="`tab-${t.label.toLowerCase()}`">
      <Icon :name="t.icon" />
      <span>{{ t.label }}</span>
    </RouterLink>
  </nav>
  <Toast />
</template>

<style scoped>
.error-banner {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: calc(env(safe-area-inset-top) + 6px) 8px 6px 16px;
  background: var(--late-soft);
  color: var(--late);
  font-size: 0.88rem;
  font-weight: 500;
}
.error-banner span {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.error-banner .icon-btn {
  color: inherit;
}
.demo-strip {
  padding: calc(env(safe-area-inset-top) + 4px) 16px 4px;
  background: var(--raised);
  color: var(--muted);
  font-size: 0.78rem;
  text-align: center;
}
.demo-strip + :deep(.page) {
  padding-top: 10px;
}
.tabbar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  display: flex;
  justify-content: center;
  height: calc(var(--tabbar-h) + env(safe-area-inset-bottom));
  padding-bottom: env(safe-area-inset-bottom);
  border-top: 1px solid var(--border);
  background: color-mix(in srgb, var(--bg) 92%, transparent);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}
.tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  flex: 1;
  max-width: 140px;
  height: var(--tabbar-h);
  color: var(--muted);
  font-size: 0.7rem;
  font-weight: 500;
  text-decoration: none;
}
.tab svg {
  width: 24px;
  height: 24px;
}
.tab.active {
  color: var(--accent);
}
</style>
