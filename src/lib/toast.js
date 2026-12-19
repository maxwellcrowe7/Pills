import { reactive } from 'vue'

// One toast at a time, with an optional action ("Undo", "Change time").
export const toast = reactive({ text: '', action: null, actionLabel: '', id: 0 })
let timer

export function showToast(text, actionLabel = '', action = null, ms = 5000) {
  clearTimeout(timer)
  Object.assign(toast, { text, actionLabel, action, id: toast.id + 1 })
  timer = setTimeout(hideToast, ms)
}

export function hideToast() {
  clearTimeout(timer)
  toast.text = ''
  toast.action = null
}
