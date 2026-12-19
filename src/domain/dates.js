// Local-time date helpers. A "day" is a 'YYYY-MM-DD' string in the phone's time zone;
// a moment is a Date (stored in Supabase as timestamptz).

const pad = (n) => String(n).padStart(2, '0')

export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function parseDay(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key, n) {
  const d = parseDay(key)
  d.setDate(d.getDate() + n)
  return dayKey(d)
}

// Whole calendar days from a to b (b − a). Rounded so DST changes don't matter.
export const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 86400000)

// A day plus a clock time ('HH:MM') as a Date.
export function atTime(key, hhmm) {
  const d = parseDay(key)
  const [h, m] = hhmm.split(':').map(Number)
  d.setHours(h, m, 0, 0)
  return d
}

export const minutesOf = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export function formatTime(date) {
  const d = new Date(date)
  let h = d.getHours()
  const ampm = h < 12 ? 'AM' : 'PM'
  h = h % 12 || 12
  return `${h}:${pad(d.getMinutes())} ${ampm}`
}

export const formatClock = (hhmm) => formatTime(atTime('2000-01-01', hhmm))

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function formatDay(key, { weekday = true } = {}) {
  const d = parseDay(key)
  const base = `${MONTHS[d.getMonth()]} ${d.getDate()}`
  return weekday ? `${WEEKDAYS[d.getDay()]}, ${base}` : base
}

// "Today", "Yesterday", "Tomorrow", or "Wed, Dec 16".
export function relativeDay(key, today) {
  const diff = daysBetween(today, key)
  if (diff === 0) return 'Today'
  if (diff === -1) return 'Yesterday'
  if (diff === 1) return 'Tomorrow'
  return formatDay(key)
}

// Time-of-day relative to today: "7:42 AM", "Yesterday 11:00 PM", "Dec 16, 9:28 AM".
export function formatMoment(date, today) {
  const key = dayKey(new Date(date))
  const diff = daysBetween(today, key)
  if (diff === 0) return formatTime(date)
  if (diff === -1) return `Yesterday ${formatTime(date)}`
  if (diff === 1) return `Tomorrow ${formatTime(date)}`
  return `${formatDay(key, { weekday: false })}, ${formatTime(date)}`
}

// "5h ago", "2h 20m ago", "12m ago".
export function formatDuration(ms) {
  const mins = Math.max(0, Math.round(ms / 60000))
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (!h) return `${m}m`
  return m ? `${h}h ${m}m` : `${h}h`
}

// For <input type="datetime-local">: 'YYYY-MM-DDTHH:MM' in local time, and back.
export const toLocalInput = (date) => {
  const d = new Date(date)
  return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
export const fromLocalInput = (value) => new Date(value)
