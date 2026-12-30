// Browser-side helpers for phone notifications (Web Push). Everything is guarded so it is a safe
// no-op on the server and on browsers without push support.
import { notificationService } from '~/services/notification.service'

export function pushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

// The server hands out the VAPID key in URL-safe base64; pushManager.subscribe wants raw bytes.
export function urlBase64ToUint8Array(base64) {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(padded)
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

async function registration() {
  return navigator.serviceWorker.register('/sw.js', { scope: '/' }).then(() => navigator.serviceWorker.ready)
}

/** The push subscription of this browser, or null (never prompts). */
export async function currentSubscription() {
  if (!pushSupported()) return null
  const reg = await navigator.serviceWorker.getRegistration('/sw.js')
  return reg ? reg.pushManager.getSubscription() : null
}

/**
 * Subscribes this browser and tells the server. Asks for permission when it has not been granted yet,
 * so call it from a tap. Returns 'enabled' | 'denied' | 'unsupported' | 'unavailable'.
 */
export async function enablePush({ prompt = true } = {}) {
  if (!pushSupported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  if (Notification.permission !== 'granted') {
    if (!prompt) return 'denied'
    const answer = await Notification.requestPermission()
    if (answer !== 'granted') return 'denied'
  }

  const { data } = await notificationService.pushPublicKey()
  if (!data?.publicKey) return 'unavailable' // push is not configured on the server

  const reg = await registration()
  const sub =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(data.publicKey),
    }))
  // Always (re)send: it re-attaches this device to whoever is signed in now.
  await notificationService.pushSubscribe(sub.toJSON())
  return 'enabled'
}

/** Stops notifications on this device (server forgets it, browser drops it). */
export async function disablePush() {
  const sub = await currentSubscription()
  if (!sub) return
  try {
    await notificationService.pushUnsubscribe(sub.endpoint)
  } finally {
    await sub.unsubscribe().catch(() => {})
  }
}
