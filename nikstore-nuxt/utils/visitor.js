// Anonymous visitor id for the dashboard's visitor counts. It is a random string the browser makes
// up for itself — not tied to a name, phone number, account or IP — and it is only used to tell
// "same visitor again" from "new visitor".

const KEY = 'nikstore-vid'
const VALID = /^[A-Za-z0-9-]{16,64}$/

let memoryId = null // used when storage is blocked, so one page load still counts as one visitor

export function newVisitorId() {
  const c = globalThis.crypto
  if (c?.randomUUID) return c.randomUUID()
  const bytes = new Uint8Array(16)
  if (c?.getRandomValues) c.getRandomValues(bytes)
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function getVisitorId(storage = globalThis.localStorage) {
  try {
    const saved = storage?.getItem(KEY)
    if (saved && VALID.test(saved)) return saved
    const id = newVisitorId()
    storage?.setItem(KEY, id)
    return id
  } catch {
    memoryId = memoryId || newVisitorId()
    return memoryId
  }
}

/** Staff browsing their own shop should not inflate the numbers. */
export const isStaff = (user) => ['admin', 'manager'].includes(user?.role)
