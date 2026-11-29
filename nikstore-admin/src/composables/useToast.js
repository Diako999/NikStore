import { reactive } from 'vue'

// Tiny global toast store. Used by components via useToast() and by the HTTP layer via `toast`.
const state = reactive({ items: [] })
let nextId = 1

function dismiss(id) {
  const i = state.items.findIndex((t) => t.id === id)
  if (i >= 0) state.items.splice(i, 1)
}

function push(type, message, ms) {
  if (!message) return null
  // The same message twice within a second is one problem, not two (e.g. a retried request).
  const dup = state.items.find((t) => t.type === type && t.message === message && Date.now() - t.at < 1000)
  if (dup) return dup.id
  const id = nextId++
  state.items.push({ id, type, message, at: Date.now() })
  if (ms) setTimeout(() => dismiss(id), ms)
  return id
}

export const toast = {
  success: (message) => push('success', message, 3500),
  error: (message) => push('error', message, 8000),
  dismiss,
}

export function useToast() {
  return { toasts: state.items, ...toast }
}
