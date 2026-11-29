import { defineStore } from 'pinia'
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
export const useCartStore = defineStore('cart', () => {
  const items = ref(loadPersisted())

  if (typeof window !== 'undefined') {
    watch(items, (val) => {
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
    const existing = items.value.find((i) => sameLine(i, productId, variantId))
    if (existing) {
      existing.qty += qty
    } else {
      items.value.push({ productId, variantId, name, image, price, slug, variant, qty })
    }
  }

  function removeItem(productId, variantId) {
    items.value = items.value.filter((i) => !sameLine(i, productId, variantId))
  }

  function updateQty(productId, variantId, qty) {
    const line = items.value.find((i) => sameLine(i, productId, variantId))
    if (!line) return
    if (qty <= 0) return removeItem(productId, variantId)
    line.qty = qty
  }

  function clear() {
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
    items, totalCount, totalPrice, priceChanges,
    addItem, removeItem, updateQty, clear, refreshPrices, dismissPriceChanges,
  }
})
