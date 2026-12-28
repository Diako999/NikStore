import { defineStore, skipHydrate } from 'pinia'
import { ref, computed, watch } from 'vue'

const STORAGE_KEY = 'nikstore-cart'

// A cart line needs the variant's *id* — that is what the API orders by.
// `variant` is only the human-readable label ("سایز: 6، رنگ: سبز") for display.
// Lines saved by older versions only had the label, so they can never be ordered
// and are dropped on load instead of failing at checkout.
function isValidLine(i) {
  return !!i && typeof i.productId === 'string' && typeof i.variantId === 'string' && !!i.variantId
    && Number.isFinite(i.qty) && i.qty > 0
}

function loadPersisted() {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter(isValidLine) : []
  } catch {
    return []
  }
}

// Guest-friendly cart: lives in localStorage, one line per product + variant.
//
// The saved lines are NOT read while the store is created. On a server-rendered page Pinia
// restores the server's state (an empty cart) over whatever the store starts with, and the
// watcher below would then save that empty cart over the customer's real one — so closing the
// browser and coming back lost everything. Instead the store starts empty (which also matches
// the server HTML, so hydration is clean), `items` opts out of that restore with skipHydrate,
// and plugins/00.persisted-stores.client.ts calls loadFromStorage() once the page is hydrated.
// Nothing is written back until the saved lines have been read.
export const useCartStore = defineStore('cart', () => {
  const items = ref([])
  let loaded = false

  function loadFromStorage() {
    if (loaded) return
    loaded = true
    if (!items.value.length) items.value = loadPersisted()
  }

  if (typeof window !== 'undefined') {
    watch(items, (val) => {
      if (!loaded) return
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(val))
      } catch {
        // storage full/blocked — the cart still works for this session
      }
    }, { deep: true })
  }

  const totalCount = computed(() => items.value.reduce((sum, i) => sum + i.qty, 0))
  const totalPrice = computed(() => items.value.reduce((sum, i) => sum + i.price * i.qty, 0))

  const sameLine = (i, productId, variantId) => i.productId === productId && i.variantId === variantId

  function addItem({ productId, variantId, name, image, price, slug, variant = null, qty = 1 }) {
    if (!productId || !variantId) return
    loadFromStorage()
    const existing = items.value.find((i) => sameLine(i, productId, variantId))
    if (existing) {
      existing.qty += qty
    } else {
      items.value.push({ productId, variantId, name, image, price, slug, variant, qty })
    }
  }

  function removeItem(productId, variantId) {
    loadFromStorage()
    items.value = items.value.filter((i) => !sameLine(i, productId, variantId))
  }

  function updateQty(productId, variantId, qty) {
    const line = items.value.find((i) => sameLine(i, productId, variantId))
    if (!line) return
    if (qty <= 0) return removeItem(productId, variantId)
    line.qty = qty
  }

  function clear() {
    loaded = true
    items.value = []
  }

  // Prices the customer sees must match what the server will charge. Product pages are cached
  // for up to a minute (and the cart lives in the browser for days), so a price or discount that
  // changed in the admin can leave a stale price in the cart. This re-reads each product's live
  // variant price, corrects the lines, and remembers what changed so the page can say so.
  const priceChanges = ref([])
  const defaultFetchProduct = (slug) => $fetch(`/api/v1/products/slug/${encodeURIComponent(slug)}`)

  async function refreshPrices(fetchProduct = defaultFetchProduct) {
    const slugs = [...new Set(items.value.map((i) => i.slug).filter(Boolean))]
    const loaded = await Promise.all(slugs.map(async (slug) => {
      try {
        const res = await fetchProduct(slug)
        return [slug, res?.data ?? res]
      } catch {
        return [slug, null] // offline / product gone: keep the line as it is, the server re-prices the order anyway
      }
    }))
    const bySlug = new Map(loaded)
    const changes = []
    for (const line of items.value) {
      const variant = (bySlug.get(line.slug)?.variants ?? []).find((v) => v._id === line.variantId)
      if (!variant) continue
      const live = typeof variant.finalPrice === 'number' ? variant.finalPrice : variant.price
      if (Number.isFinite(live) && live !== line.price) {
        changes.push({ name: line.name, from: line.price, to: live })
        line.price = live
      }
    }
    priceChanges.value = changes
    return changes
  }

  function dismissPriceChanges() {
    priceChanges.value = []
  }

  return {
    items: skipHydrate(items), totalCount, totalPrice, priceChanges,
    loadFromStorage, addItem, removeItem, updateQty, clear, refreshPrices, dismissPriceChanges,
  }
})
