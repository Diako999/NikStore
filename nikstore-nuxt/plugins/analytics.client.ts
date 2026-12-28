import { useAuthStore } from '~/stores/auth.store'
import { getVisitorId, isStaff } from '~/utils/visitor'

// Reports each page view to the backend for the admin dashboard's visitor numbers. Fire-and-forget:
// it never delays or breaks the page, and nothing personal is sent — only a random anonymous id.
export default defineNuxtPlugin((nuxtApp) => {
  const auth = useAuthStore(nuxtApp.$pinia as any)
  let lastPath = ''
  let lastAt = 0

  const report = (path: string) => {
    if (isStaff(auth.user)) return
    const now = Date.now()
    if (path === lastPath && now - lastAt < 1500) return // double-fired navigation
    lastPath = path
    lastAt = now
    try {
      fetch('/api/v1/analytics/hit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vid: getVisitorId() }),
        keepalive: true,
      }).catch(() => {})
    } catch {
      // analytics must never get in the way
    }
  }

  // The auth plugin has finished by the time the app mounts, so the staff check above is accurate.
  nuxtApp.hook('app:mounted', () => {
    const router = useRouter()
    report(router.currentRoute.value.fullPath)
    router.afterEach((to, from) => {
      if (to.path !== from.path) report(to.fullPath)
    })
  })
})
