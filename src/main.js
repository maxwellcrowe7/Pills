import { createApp } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import LoginView from './views/LoginView.vue'
import TodayView from './views/TodayView.vue'
import MedsView from './views/MedsView.vue'
import MedFormView from './views/MedFormView.vue'
import HistoryView from './views/HistoryView.vue'
import SettingsView from './views/SettingsView.vue'
import { state } from './data/store.js'
import { restoreSession } from './data/session.js'
import { startAutoRefresh } from './lib/autoRefresh.js'
import { startClock } from './lib/clock.js'
import './styles.css'

// Hash routing works on a GitHub Pages subpath without server config.
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/login', component: LoginView },
    { path: '/', component: TodayView },
    { path: '/meds', component: MedsView },
    { path: '/meds/new', component: MedFormView },
    { path: '/meds/:id', component: MedFormView, props: true },
    { path: '/history', component: HistoryView },
    { path: '/settings', component: SettingsView },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

// Nothing but the login screen until data is loaded (signed in, or demo mode).
router.beforeEach((to) => {
  if (!state.ready && to.path !== '/login') return '/login'
  if (state.ready && to.path === '/login') return '/'
})

startAutoRefresh()
startClock()

restoreSession()
  .catch((error) => {
    console.error(error)
    state.error = `Couldn't load your data: ${error.message}`
  })
  .finally(() => createApp(App).use(router).mount('#app'))

// Phase 2 (push reminders) will register a service worker here.
