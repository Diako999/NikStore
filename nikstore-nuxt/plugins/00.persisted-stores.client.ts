import { useCartStore } from '~/stores/cart.store'
import { useWishlistStore } from '~/stores/wishlist.store'

// Reads the guest cart and favorites back from localStorage (see the note in cart.store.js).
// Runs before the other plugins (hence the `00.` prefix).
//  - Server-rendered page: wait until it has hydrated, so the first client render matches the
//    server HTML (empty cart) and Vue reports no hydration mismatch.
//  - Client-only page (cart, checkout, …): there is no server HTML to match, and the page reads
//    the cart as soon as it mounts, so load right away.
export default defineNuxtPlugin((nuxtApp) => {
  const load = () => {
    useCartStore(nuxtApp.$pinia as any).loadFromStorage()
    useWishlistStore(nuxtApp.$pinia as any).loadFromStorage()
  }
  if (nuxtApp.payload.serverRendered) nuxtApp.hook('app:mounted', load)
  else load()
})
