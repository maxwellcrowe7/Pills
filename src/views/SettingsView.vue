<script setup>
import { reactive, ref, computed } from 'vue'
import { state, saveSettings } from '../data/store.js'
import { signOut, isConfigured } from '../data/session.js'
import { SLOTS, DEFAULT_SETTINGS } from '../domain/slots.js'
import { showToast } from '../lib/toast.js'

const f = reactive({ ...state.settings })
const busy = ref(false)
const dirty = computed(() => Object.keys(DEFAULT_SETTINGS).some((k) => String(f[k]) !== String(state.settings[k])))
const valid = computed(() => SLOTS.every((s) => /^\d\d:\d\d$/.test(f[s.key] ?? '')) && Number(f.low_days) >= 0 && Number(f.low_days) <= 60)

async function save() {
  busy.value = true
  try {
    await saveSettings({ ...f, low_days: Math.floor(Number(f.low_days)) })
    showToast('Settings saved.')
  } finally {
    busy.value = false
  }
}

function reset() {
  Object.assign(f, DEFAULT_SETTINGS)
}
</script>

<template>
  <main class="page">
    <header class="page-head">
      <h1 class="page-title">Settings</h1>
    </header>

    <h2 class="section-head"><span>Time slots</span></h2>
    <p class="help intro">These set the order on Today and when a dose counts as due (from an hour before) or overdue (two hours after).</p>
    <div class="slot-grid">
      <label v-for="s in SLOTS" :key="s.key" class="field">
        <span class="label">{{ s.label }}</span>
        <input v-model="f[s.key]" type="time" class="input" :data-test="`s-${s.key}`" />
      </label>
    </div>

    <h2 class="section-head"><span>Running low</span></h2>
    <label class="field low">
      <span class="label">Warn when this many days are left</span>
      <input v-model.number="f.low_days" type="number" min="0" max="60" step="1" inputmode="numeric" class="input" data-test="s-low" />
      <span class="help">Pharmacies and doctors' offices need a day or two.</span>
    </label>

    <div class="save-row">
      <button class="btn" data-test="s-reset" @click="reset">Defaults</button>
      <button class="btn primary" :disabled="busy || !dirty || !valid" data-test="s-save" @click="save">Save</button>
    </div>

    <h2 class="section-head"><span>Account</span></h2>
    <div class="account">
      <p v-if="state.demo" class="muted">Sample data. Nothing is saved, and it resets when you reload.{{ isConfigured ? '' : ' Supabase isn’t set up in this copy.' }}</p>
      <p v-else class="muted email">Signed in as {{ state.email }}</p>
      <button class="btn" data-test="sign-out" @click="signOut">{{ !state.demo ? 'Sign out' : isConfigured ? 'Leave demo' : 'Reset sample data' }}</button>
    </div>
  </main>
</template>

<style scoped>
.intro {
  margin: 8px 0 12px;
}
.slot-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 12px;
}
.low {
  margin-top: 12px;
}
.low .input {
  max-width: 120px;
}
.save-row {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
.account {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 12px;
}
.account p {
  flex: 1;
  min-width: 0;
  font-size: 0.9rem;
  overflow-wrap: anywhere;
}
</style>
