// Pure helpers for the discount form: validation, payload building, date handling.
// Kept out of the component so the rules can be unit-tested.

const pad = (n) => String(n).padStart(2, '0')

/** ISO string from the API -> "YYYY-MM-DD" in the admin's LOCAL time (not UTC, which can be the previous day). */
export function toLocalDateInput(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** A start date means "from the beginning of that day". */
export const startOfDayISO = (dateStr) => new Date(`${dateStr}T00:00:00`).toISOString()

/**
 * An end date means "until the END of that day". A bare date used to be saved as 00:00, so a
 * discount "ending on the 5th" actually stopped at the start of the 5th.
 */
export const endOfDayISO = (dateStr) => new Date(`${dateStr}T23:59:59.999`).toISOString()

export function emptyDiscountForm() {
  return {
    title: '', description: '', discountType: 'percentage', value: null,
    maxDiscountAmount: null, code: '',
    // "Applies to": everything, or any mix of products / categories / brands.
    appliesToAll: true, productIds: [], categoryIds: [], brandIds: [],
    startDate: '', endDate: '', minOrderAmount: null, isActive: true,
  }
}

const idOf = (x) => (typeof x === 'string' ? x : x?._id)

/**
 * The API's targetType for the current picks. Single-kind picks keep the original types
 * (so old code and old records stay valid); a mix of kinds uses "selection".
 */
export function targetTypeOf(f) {
  if (f.appliesToAll) return 'all'
  const kinds = [(f.productIds || []).length, (f.categoryIds || []).length, (f.brandIds || []).length]
    .filter(Boolean).length
  if (kinds > 1) return 'selection'
  if ((f.productIds || []).length) return 'products'
  if ((f.categoryIds || []).length) return 'categories'
  if ((f.brandIds || []).length) return 'brands'
  return 'selection' // nothing picked yet — validateDiscountForm reports it
}

/** Returns a list of problems in Persian; empty means the form can be submitted. */
export function validateDiscountForm(f) {
  const errors = []
  if (!(f.title || '').trim()) errors.push('عنوان تخفیف را وارد کنید')

  const value = Number(f.value)
  if (!(value > 0)) errors.push('مقدار تخفیف را وارد کنید (بزرگ‌تر از صفر)')
  else if (f.discountType === 'percentage' && value > 100) errors.push('درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد')

  const code = (f.code || '').trim()
  if (code && !/^[A-Za-z0-9-]{3,20}$/.test(code)) errors.push('کد تخفیف باید ۳ تا ۲۰ حرف انگلیسی، عدد یا خط تیره باشد')

  if (!f.appliesToAll && !(f.productIds || []).length && !(f.categoryIds || []).length && !(f.brandIds || []).length)
    errors.push('حداقل یک محصول یا دسته‌بندی را انتخاب کنید (یا «همه محصولات» را روشن کنید)')

  if (f.startDate && f.endDate && f.endDate < f.startDate) errors.push('تاریخ پایان باید بعد از تاریخ شروع باشد')
  return errors
}

/** Builds the body for POST/PATCH /discounts from the form state. */
export function buildDiscountPayload(f) {
  const targetType = targetTypeOf(f)
  const products = (f.productIds || []).map(idOf)
  const categories = [...(f.categoryIds || [])]
  const brands = [...(f.brandIds || [])]

  const payload = {
    title: f.title.trim(),
    description: (f.description || '').trim(),
    discountType: f.discountType,
    value: Number(f.value),
    targetType,
    isActive: !!f.isActive,
    targetIds: [],
    brandIds: [],
    productIds: [],
  }
  // Optional fields are always sent: null removes the stored value. Leaving them out of an edit
  // used to keep the old coupon code, cap or dates forever.
  const code = (f.code || '').trim()
  payload.code = code ? code.toUpperCase() : null
  payload.maxDiscountAmount =
    f.discountType === 'percentage' && f.maxDiscountAmount ? Number(f.maxDiscountAmount) : null
  payload.minOrderAmount = f.minOrderAmount ? Number(f.minOrderAmount) : null
  payload.startDate = f.startDate ? startOfDayISO(f.startDate) : null
  payload.endDate = f.endDate ? endOfDayISO(f.endDate) : null

  // targetIds hold product ids ("products") or category ids (everything else).
  if (targetType === 'products') payload.targetIds = products
  if (targetType === 'categories') payload.targetIds = categories
  if (targetType === 'brands') payload.brandIds = brands
  if (targetType === 'selection') {
    payload.productIds = products
    payload.targetIds = categories
    payload.brandIds = brands
  }
  return payload
}

/** Form state from a discount row returned by the API (for editing). */
export function formFromDiscount(row) {
  const ids = (row.targetIds || []).map(String)
  const brands = (row.brandIds || []).map(String)
  const base = {
    ...emptyDiscountForm(),
    title: row.title || '',
    description: row.description || '',
    discountType: row.discountType,
    value: row.value,
    maxDiscountAmount: row.maxDiscountAmount ?? null,
    code: row.code || '',
    startDate: toLocalDateInput(row.startDate),
    endDate: toLocalDateInput(row.endDate),
    minOrderAmount: row.minOrderAmount ?? null,
    isActive: row.isActive !== false,
    appliesToAll: row.targetType === 'all',
  }
  switch (row.targetType) {
    case 'products': return { ...base, productIds: ids }
    case 'categories': return { ...base, categoryIds: ids }
    case 'brands': return { ...base, brandIds: brands }
    case 'brand_category': return { ...base, categoryIds: ids, brandIds: brands }
    case 'selection': return { ...base, productIds: (row.productIds || []).map(String), categoryIds: ids, brandIds: brands }
    default: return base
  }
}

/** Short text for the list's "scope" column. */
export function targetSummary(row, fa = (n) => n) {
  const nT = (row.targetIds || []).length
  const nB = (row.brandIds || []).length
  switch (row.targetType) {
    case 'all': return 'همه محصولات'
    case 'products': return `${fa(nT)} محصول`
    case 'categories': return `${fa(nT)} دسته‌بندی`
    case 'brands': return `${fa(nB)} برند`
    case 'brand_category': return `${fa(nB)} برند + ${fa(nT)} دسته`
    case 'selection': {
      const nP = (row.productIds || []).length
      return [nP && `${fa(nP)} محصول`, nT && `${fa(nT)} دسته`, nB && `${fa(nB)} برند`].filter(Boolean).join(' + ')
    }
    default: return row.targetType
  }
}

/** Worked example for the form: what a product of `base` toman costs after this discount. */
export function discountPreview(f, base = 1000000) {
  const value = Number(f.value)
  if (!(value > 0)) return null
  let off = f.discountType === 'percentage' ? (base * Math.min(value, 100)) / 100 : value
  const cap = Number(f.maxDiscountAmount)
  if (f.discountType === 'percentage' && cap > 0) off = Math.min(off, cap)
  return { original: base, final: Math.max(0, Math.round(base - off)) }
}

// ── A product's own discount (the card inside the product form) ──────────────

export const emptyProductDiscount = () => ({ enabled: false, discountType: 'percentage', value: null, startDate: '', endDate: '' })

/** Card state from the discount the API returned for this product (null = none). */
export function productDiscountFromRow(row) {
  if (!row) return emptyProductDiscount()
  return {
    enabled: row.isActive !== false,
    discountType: row.discountType || 'percentage',
    value: row.value ?? null,
    startDate: toLocalDateInput(row.startDate),
    endDate: toLocalDateInput(row.endDate),
  }
}

/** Persian problems with the card, [] when it can be saved (a switched-off card is always fine). */
export function validateProductDiscount(d) {
  if (!d.enabled) return []
  const errors = []
  const value = Number(d.value)
  if (!(value > 0)) errors.push('مقدار تخفیف محصول را وارد کنید (بزرگ‌تر از صفر)')
  else if (d.discountType === 'percentage' && value > 100) errors.push('درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد')
  if (d.startDate && d.endDate && d.endDate < d.startDate) errors.push('تاریخ پایان تخفیف باید بعد از تاریخ شروع باشد')
  return errors
}

/** Body for PUT /products/admin/:id/discount. */
export function buildProductDiscountPayload(d) {
  const payload = { discountType: d.discountType, value: Number(d.value), isActive: true }
  if (d.startDate) payload.startDate = startOfDayISO(d.startDate)
  if (d.endDate) payload.endDate = endOfDayISO(d.endDate)
  return payload
}

/** Lowest selling price among the variants being edited — the "from" price shown in the example. */
export function lowestVariantPrice(variants) {
  const prices = (variants || []).filter((v) => v.isActive !== false).map((v) => Number(v.price)).filter((p) => p > 0)
  return prices.length ? Math.min(...prices) : 0
}
