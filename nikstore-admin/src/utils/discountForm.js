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
    maxDiscountAmount: null, code: '', targetType: 'all',
    productIds: [], categoryIds: [], brandIds: [],
    startDate: '', endDate: '', minOrderAmount: null, isActive: true,
  }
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

  const needs = {
    products: [f.productIds, 'حداقل یک محصول را انتخاب کنید'],
    categories: [f.categoryIds, 'حداقل یک دسته‌بندی را انتخاب کنید'],
    brands: [f.brandIds, 'حداقل یک برند را انتخاب کنید'],
  }[f.targetType]
  if (needs && !(needs[0] || []).length) errors.push(needs[1])
  if (f.targetType === 'brand_category' && !(f.categoryIds || []).length && !(f.brandIds || []).length)
    errors.push('حداقل یک برند یا یک دسته‌بندی را انتخاب کنید')

  if (f.startDate && f.endDate && f.endDate < f.startDate) errors.push('تاریخ پایان باید بعد از تاریخ شروع باشد')
  return errors
}

const idOf = (x) => (typeof x === 'string' ? x : x?._id)

/** Builds the body for POST/PATCH /discounts from the form state. */
export function buildDiscountPayload(f) {
  const payload = {
    title: f.title.trim(),
    description: (f.description || '').trim() || undefined,
    discountType: f.discountType,
    value: Number(f.value),
    targetType: f.targetType,
    isActive: !!f.isActive,
    targetIds: [],
    brandIds: [],
  }
  if (f.maxDiscountAmount) payload.maxDiscountAmount = Number(f.maxDiscountAmount)
  if (f.minOrderAmount) payload.minOrderAmount = Number(f.minOrderAmount)
  const code = (f.code || '').trim()
  if (code) payload.code = code.toUpperCase()
  if (f.startDate) payload.startDate = startOfDayISO(f.startDate)
  if (f.endDate) payload.endDate = endOfDayISO(f.endDate)

  // targetIds hold product ids OR category ids depending on the type; brandIds are separate.
  if (f.targetType === 'products') payload.targetIds = f.productIds.map(idOf)
  if (f.targetType === 'categories' || f.targetType === 'brand_category') payload.targetIds = [...f.categoryIds]
  if (f.targetType === 'brands' || f.targetType === 'brand_category') payload.brandIds = [...f.brandIds]
  return payload
}

/** Form state from a discount row returned by the API (for editing). */
export function formFromDiscount(row) {
  const ids = (row.targetIds || []).map(String)
  return {
    ...emptyDiscountForm(),
    title: row.title || '',
    description: row.description || '',
    discountType: row.discountType,
    value: row.value,
    maxDiscountAmount: row.maxDiscountAmount ?? null,
    code: row.code || '',
    targetType: row.targetType,
    productIds: row.targetType === 'products' ? ids : [],
    categoryIds: row.targetType === 'categories' || row.targetType === 'brand_category' ? ids : [],
    brandIds: (row.brandIds || []).map(String),
    startDate: toLocalDateInput(row.startDate),
    endDate: toLocalDateInput(row.endDate),
    minOrderAmount: row.minOrderAmount ?? null,
    isActive: row.isActive !== false,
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
    default: return row.targetType
  }
}
