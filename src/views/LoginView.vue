<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { signIn, startDemo } from '../data/session.js'

// Same account as Upkeep and your other tools (one shared Supabase project).
const router = useRouter()
const logo = `${import.meta.env.BASE_URL}icon.svg`
const email = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)

async function submit() {
  error.value = ''
  busy.value = true
  try {
    await signIn(email.value.trim(), password.value)
    router.replace('/')
  } catch (e) {
    error.value = e.message === 'Invalid login credentials' ? 'Email or password is wrong.' : e.message
  } finally {
    busy.value = false
  }
}

async function demo() {
  await startDemo()
  router.replace('/')
}
</script>

<template>
  <main class="login">
    <img :src="logo" alt="" class="logo" />
    <h1>Meds</h1>
    <form class="panel" @submit.prevent="submit">
      <label class="field">
        <span class="label">Email</span>
        <input v-model="email" type="email" class="input" autocomplete="username" required data-test="login-email" />
      </label>
      <label class="field">
        <span class="label">Password</span>
        <input v-model="password" type="password" class="input" autocomplete="current-password" required data-test="login-password" />
      </label>
      <p v-if="error" class="error-text err">{{ error }}</p>
      <button type="submit" class="btn primary wide" :disabled="busy" data-test="login-submit">{{ busy ? 'Signing in…' : 'Sign in' }}</button>
      <p class="help hint">Use the same account as Upkeep.</p>
    </form>
    <button class="btn wide demo" data-test="login-demo" @click="demo">Try with sample data</button>
    <p class="help note">Sample data isn't saved and resets when you reload.</p>
  </main>
</template>

<style scoped>
.login {
  max-width: 380px;
  margin: 0 auto;
  padding: calc(env(safe-area-inset-top) + 8vh) 16px 32px;
}
.logo {
  display: block;
  width: 72px;
  height: 72px;
  margin: 0 auto 12px;
  border-radius: 18px;
  box-shadow: var(--shadow);
}
h1 {
  margin: 0 0 16px;
  text-align: center;
  font-size: 1.6rem;
}
.panel {
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: 14px;
}
.err {
  margin: -4px 0 12px;
}
.hint {
  margin-top: 10px;
  text-align: center;
}
.demo {
  margin-top: 16px;
}
.note {
  margin-top: 8px;
  text-align: center;
}
</style>
