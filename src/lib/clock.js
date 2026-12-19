import { reactive } from 'vue'
import { dayKey } from '../domain/dates.js'

// A ticking "now" so due/overdue and "next OK at" update without a reload.
export const clock = reactive({ now: new Date(), today: dayKey(new Date()) })

export function startClock() {
  const tick = () => {
    clock.now = new Date()
    clock.today = dayKey(clock.now)
  }
  setInterval(tick, 30 * 1000)
  document.addEventListener('visibilitychange', tick)
}
