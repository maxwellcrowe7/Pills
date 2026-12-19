import { refreshStore } from '../data/store.js'
import { supabase } from './supabase.js'
import { TABLES } from '../data/supabaseRepo.js'

// Keeps devices in step (same approach as Upkeep): reload on Supabase change events,
// when you come back to the app, and every couple of minutes as a fallback. Waits while
// you're typing so nothing you're editing gets swapped out.
const EVERY = 2 * 60 * 1000
const MIN_GAP = 15 * 1000

let last = Date.now()
let soon = null

function typing() {
  const el = document.activeElement
  return el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))
}

async function refresh({ now = false } = {}) {
  if (document.hidden || typing() || (!now && Date.now() - last < MIN_GAP)) return
  last = Date.now()
  try {
    await refreshStore()
  } catch {
    // Offline or a hiccup: keep what's on screen and try again next time.
  }
}

function changed() {
  clearTimeout(soon)
  soon = setTimeout(() => (typing() ? changed() : refresh({ now: true })), typing() ? 3000 : 600)
}

export function startAutoRefresh() {
  document.addEventListener('visibilitychange', () => refresh())
  window.addEventListener('focus', () => refresh())
  setInterval(refresh, EVERY)
}

// Live updates, once signed in. Does nothing until the tables are in Supabase's realtime list.
export function startLiveUpdates() {
  if (!supabase) return
  const channel = supabase.channel('med-tracker-sync')
  for (const table of Object.values(TABLES)) channel.on('postgres_changes', { event: '*', schema: 'public', table }, changed)
  channel.subscribe()
}
