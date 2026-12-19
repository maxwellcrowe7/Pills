<script setup>
// Line icons on a 24×24 grid, drawn centered in the box so they sit centered in buttons.
defineProps({ name: { type: String, required: true } })
</script>

<template>
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <template v-if="name === 'today'"><circle cx="12" cy="12" r="9" /><path d="M8 12.2l2.7 2.6L16 9.4" /></template>
    <template v-else-if="name === 'pill'"><g transform="rotate(-45 12 12)"><rect x="4" y="8.5" width="16" height="7" rx="3.5" /><path d="M12 8.5v7" /></g></template>
    <template v-else-if="name === 'history'"><path d="M3.5 12a8.5 8.5 0 1 0 2.5-6" /><path d="M3.5 4.5V8H7" /><path d="M12 7.5V12l3 2" /></template>
    <template v-else-if="name === 'settings'"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></template>
    <template v-else-if="name === 'plus'"><path d="M12 5v14M5 12h14" /></template>
    <template v-else-if="name === 'left'"><path d="M15 6l-6 6 6 6" /></template>
    <template v-else-if="name === 'right'"><path d="M9 6l6 6-6 6" /></template>
    <template v-else-if="name === 'down'"><path d="M6 9l6 6 6-6" /></template>
    <template v-else-if="name === 'check'"><path d="M5 12.5l4.5 4.5L19 7.5" /></template>
    <template v-else-if="name === 'close'"><path d="M6 6l12 12M18 6L6 18" /></template>
    <template v-else-if="name === 'pencil'"><path d="M15.5 4.5l4 4L8 20H4v-4z" /><path d="M13 7l4 4" /></template>
    <template v-else-if="name === 'refill'"><path d="M20 12a8 8 0 1 1-2.3-5.7" /><path d="M20 4v4.5h-4.5" /><path d="M12 8.5v7M8.5 12h7" /></template>
    <template v-else-if="name === 'count'"><path d="M9 4L7 20M17 4l-2 16M4.5 9h15M4 15h15" /></template>
    <template v-else-if="name === 'archive'"><rect x="3.5" y="4" width="17" height="4.5" rx="1" /><path d="M5 8.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8.5M10 12.5h4" /></template>
    <template v-else-if="name === 'restore'"><path d="M9 14L4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></template>
    <template v-else-if="name === 'warning'"><path d="M12 3.5L2.5 20h19z" /><path d="M12 10v4.5" /><circle cx="12" cy="17.3" r="0.4" fill="currentColor" /></template>
    <template v-else-if="name === 'clock'"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></template>
    <template v-else-if="name === 'calendar'"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></template>
    <template v-else-if="name === 'trash'"><path d="M4 7h16M10 3.5h4M6 7l1 13h10l1-13M10 11v5M14 11v5" /></template>
  </svg>
</template>
