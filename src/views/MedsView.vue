<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import RefillSheet from '../components/RefillSheet.vue'
import FixCountSheet from '../components/FixCountSheet.vue'
import { state, setArchived } from '../data/store.js'
import { remainingPills, daysOfSupply, daysLeftText, lowSupplyWarnings } from '../domain/inventory.js'
import { displayName, isScheduled, plural, courseProgress, describeMax } from '../domain/meds.js'
import { medSlots } from '../domain/slots.js'
import { clock } from '../lib/clock.js'
import { showToast } from '../lib/toast.js'

const router = useRouter()
const sorted = (list) => [...list].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name))
const active = computed(() => sorted(state.meds.filter((m) => !m.archived)))
const archived = computed(() => sorted(state.meds.filter((m) => m.archived)))
const showArchived = ref(false)
const refillFor = ref(null)
const fixFor = ref(null)

// Same rule as the Today banner (skips a course that ends before the bottle runs out).
const lowIds = computed(
  () => new Set(lowSupplyWarnings({ meds: state.meds, logs: state.logs, adjustments: state.adjustments, settings: state.settings, today: clock.today, now: clock.now }).map((w) => w.med.id)),
)

function info(med) {
  const left = remainingPills(med, state.logs, state.adjustments)
  const days = daysOfSupply(med, left)
  const ended = med.course_end && clock.today > med.course_end
  return {
    left,
    days,
    ended,
    low: lowIds.value.has(med.id),
    schedule: isScheduled(med) ? medSlots(med, state.settings).map((s) => s.label).join(', ') : `As needed${med.min_gap_hours ? `, every ${+med.min_gap_hours}h` : ''}`,
    course: courseProgress(med, clock.today),
    max: describeMax(med),
  }
}

async function restore(med) {
  await setArchived(med, false)
  showToast(`${displayName(med)} is back on your list.`)
}
</script>

<template>
  <main class="page">
    <header class="page-head">
      <h1 class="page-title">Medications</h1>
      <button class="icon-btn" aria-label="Add a medication" data-test="add-med" @click="router.push('/meds/new')"><Icon name="plus" /></button>
    </header>

    <p v-if="!active.length" class="empty">No medications. Tap + to add one.</p>

    <ul class="cards">
      <li v-for="med in active" :key="med.id" class="card" :class="{ ended: info(med).ended }" data-test="med-card">
        <div class="top">
          <div class="titles">
            <h2 class="name">{{ med.name }}<span v-if="med.common_name" class="common"> ({{ med.common_name }})</span></h2>
            <p v-if="med.purpose" class="purpose">{{ med.purpose }}</p>
          </div>
          <button class="icon-btn edit" :aria-label="`Edit ${displayName(med)}`" data-test="edit-med" @click="router.push(`/meds/${med.id}`)"><Icon name="pencil" /></button>
        </div>

        <div class="meta">
          <p>{{ [med.strength, `${plural(med.pills_per_dose, 'pill')} per dose`].filter(Boolean).join(' · ') }}</p>
          <p>{{ info(med).schedule }}</p>
          <p v-if="med.min_gap_hours && isScheduled(med)">At least {{ +med.min_gap_hours }}h apart</p>
          <p v-if="info(med).max">Max {{ info(med).max }}</p>
        </div>
        <p v-if="med.notes" class="notes">{{ med.notes }}</p>

        <div class="stats">
          <span class="stat"><b data-test="pills-left">{{ plural(info(med).left, 'pill') }}</b> left</span>
          <span v-if="info(med).days != null && !info(med).ended" class="stat" :class="{ low: info(med).low }" data-test="days-left">{{ daysLeftText(info(med).days, info(med).left) }}</span>
          <span v-if="med.refills_remaining > 0" class="stat">{{ plural(med.refills_remaining, 'refill') }} left</span>
          <span v-else class="stat none" data-test="no-refills">No refills left</span>
          <span v-if="info(med).course" class="tag" :class="info(med).ended ? '' : 'accent'">{{ info(med).course }}</span>
        </div>

        <div class="actions">
          <button class="btn small" data-test="refill" @click="refillFor = med"><Icon name="refill" />Refill</button>
          <button class="btn small" data-test="fix-count-btn" @click="fixFor = med"><Icon name="count" />Fix count</button>
          <button class="btn small" data-test="med-history" @click="router.push({ path: '/history', query: { med: med.id } })"><Icon name="history" />History</button>
        </div>
      </li>
    </ul>

    <section v-if="archived.length" class="archived">
      <button class="disclosure" :aria-expanded="showArchived" data-test="toggle-archived" @click="showArchived = !showArchived">
        <span>Archived</span>
        <span class="aside">{{ archived.length }}</span>
        <Icon name="down" class="chev" :class="{ open: showArchived }" />
      </button>
      <ul v-if="showArchived" class="arch-list">
        <li v-for="med in archived" :key="med.id" class="arch-row" data-test="archived-row">
          <div class="titles">
            <div class="name">{{ displayName(med) }}</div>
            <div v-if="med.purpose" class="purpose">{{ med.purpose }}</div>
          </div>
          <button class="btn small" data-test="restore" @click="restore(med)"><Icon name="restore" />Restore</button>
        </li>
      </ul>
    </section>

    <RefillSheet v-if="refillFor" :med="refillFor" @close="refillFor = null" />
    <FixCountSheet v-if="fixFor" :med="fixFor" @close="fixFor = null" />
  </main>
</template>

<style scoped>
.cards {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
}
.card {
  padding: 14px 14px 12px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface);
}
.card.ended {
  opacity: 0.7;
}
.top {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.titles {
  flex: 1;
  min-width: 0;
}
.name {
  font-size: 1.05rem;
  font-weight: 700;
  overflow-wrap: anywhere;
}
.common {
  font-weight: 500;
  color: var(--muted);
}
.purpose {
  margin-top: 2px;
  font-size: 0.9rem;
  color: var(--text);
  opacity: 0.8;
  overflow-wrap: anywhere;
}
.edit {
  margin: -8px -8px 0 0;
  color: var(--muted);
}
.edit svg {
  width: 19px;
  height: 19px;
}
.meta {
  margin-top: 8px;
  font-size: 0.84rem;
  line-height: 1.45;
  color: var(--muted);
  overflow-wrap: anywhere;
}
.notes {
  margin-top: 6px;
  font-size: 0.84rem;
  font-style: italic;
  color: var(--muted);
  overflow-wrap: anywhere;
}
.stats {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 14px;
  margin-top: 10px;
  font-size: 0.88rem;
}
.stat.low {
  color: var(--late);
  font-weight: 600;
}
.stat.none {
  color: var(--due);
  font-weight: 500;
}
.actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}
.actions .btn {
  flex: 1;
  min-width: 0;
  padding: 0 6px;
}
/* Narrow phones: drop the icons so the labels keep breathing room. */
@media (max-width: 374px) {
  .actions .btn svg {
    display: none;
  }
}
.archived {
  margin-top: 24px;
}
.disclosure {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 40px;
  padding: 0;
  border: none;
  border-bottom: 1px solid var(--border);
  background: none;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--muted);
}
.disclosure .aside {
  flex: 1;
  text-align: left;
  font-weight: 500;
  color: var(--faint);
}
.chev {
  width: 16px;
  height: 16px;
  transition: transform 0.15s;
}
.chev.open {
  transform: rotate(180deg);
}
.arch-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.arch-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--border);
}
.arch-row .name {
  font-size: 0.95rem;
  font-weight: 600;
}
.arch-row .purpose {
  font-size: 0.82rem;
  color: var(--muted);
}
</style>
