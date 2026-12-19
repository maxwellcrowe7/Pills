import { initStore, state } from './store.js'
import { createMemoryRepo } from './memoryRepo.js'
import { createSupabaseRepo } from './supabaseRepo.js'
import { buildSampleData } from './seed.js'
import { dayKey } from '../domain/dates.js'
import { supabase, isConfigured } from '../lib/supabase.js'
import { startLiveUpdates } from '../lib/autoRefresh.js'

export { isConfigured }

export const startDemo = () => initStore(createMemoryRepo(buildSampleData(dayKey(new Date()))))

async function startSupabase() {
  const { data } = await supabase.auth.getSession()
  state.email = data.session?.user.email ?? ''
  await initStore(createSupabaseRepo(supabase))
  startLiveUpdates()
}

// On launch: demo mode if Supabase isn't configured, otherwise resume a saved login.
// Returns false when the login screen is needed.
export async function restoreSession() {
  if (!isConfigured) {
    await startDemo()
    return true
  }
  const { data } = await supabase.auth.getSession()
  if (!data.session) return false
  await startSupabase()
  return true
}

export async function signIn(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  await startSupabase()
}

// Leaving demo or signing out reloads the page so no data stays in memory.
export async function signOut() {
  if (supabase) await supabase.auth.signOut()
  location.replace(location.pathname + '#/login')
  location.reload()
}
