import { watch } from 'vue'
import { useAuthStore } from '~/stores/auth.store'
import { useNotificationStore } from '~/stores/notification.store'
import { enablePush, pushSupported } from '~/utils/push'

// Keeps the unread-notifications counter fresh while a customer is signed in: once on login /
// app start, then every minute while the tab is visible, and again when they come back to it.
export default defineNuxtPlugin(() => {
  const auth = useAuthStore()
  const notifications = useNotificationStore()
  let timer: ReturnType<typeof setInterval> | null = null

  const tick = () => { if (document.visibilityState === 'visible') notifications.refresh() }

  watch(
    () => auth.isLoggedIn,
    (loggedIn) => {
      if (timer) clearInterval(timer)
      timer = null
      if (!loggedIn) return notifications.reset()
      notifications.refresh()
      // Already allowed on this device → quietly keep the phone subscription attached to this account.
      if (pushSupported() && Notification.permission === 'granted') enablePush({ prompt: false }).catch(() => {})
      timer = setInterval(tick, 60_000)
    },
    { immediate: true },
  )
  document.addEventListener('visibilitychange', () => { if (auth.isLoggedIn) tick() })
})
