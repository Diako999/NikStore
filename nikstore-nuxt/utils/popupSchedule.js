// Decides whether the admin-configured popup should be shown to this visitor right now.
// showOncePer: 'always' | 'session' | 'day' | 'week'. The key includes updatedAt, so when an
// admin edits a popup it is shown again even to visitors who dismissed the old version.

const WINDOW_MS = { day: 24 * 3600 * 1000, week: 7 * 24 * 3600 * 1000 }

export const popupKey = (p) => `nikstore-popup:${p._id}:${p.updatedAt || ''}`

function safeGet(store, key) {
  try { return store?.getItem(key) } catch { return null }
}
function safeSet(store, key, value) {
  try { store?.setItem(key, value) } catch { /* private mode / storage blocked — popup may reappear, that's fine */ }
}

export function shouldShowPopup(p, { local, session, now = Date.now() } = {}) {
  if (!p || !p._id) return false
  // Nothing to show: an empty popup is never displayed.
  if (!(p.title || p.description || p.imageUrl)) return false
  const freq = p.showOncePer || 'day'
  if (freq === 'always') return true
  if (freq === 'session') return !safeGet(session, popupKey(p))
  const last = Number(safeGet(local, popupKey(p)))
  return !last || now - last >= (WINDOW_MS[freq] ?? WINDOW_MS.day)
}

export function markPopupShown(p, { local, session, now = Date.now() } = {}) {
  const freq = p.showOncePer || 'day'
  if (freq === 'always') return
  if (freq === 'session') safeSet(session, popupKey(p), '1')
  else safeSet(local, popupKey(p), String(now))
}

/** Site path or https URL only — anything else (javascript:, data:, //host) is dropped. */
export function safePopupLink(l) {
  return typeof l === 'string' && /^(\/(?!\/)\S*|https:\/\/\S+)$/.test(l) ? l : null
}
