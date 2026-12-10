// Pure helpers for the "special offer" screen and the product form's checkbox.

const pad = (n) => String(n).padStart(2, '0')

/** ISO string -> "YYYY-MM-DDTHH:mm" in local time, for <input type="datetime-local">. */
export function toLocalDateTimeInput(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export const emptyFlashSale = () => ({
  isVisible: false, title: 'فروش ویژه امروز', subtitle: '', discountType: 'percentage',
  value: null, endDate: '', productIds: [], categoryIds: [],
})

export function flashSaleFromRecord(row) {
  if (!row) return emptyFlashSale()
  return {
    isVisible: row.isActive !== false,
    title: row.title || '',
    subtitle: row.description || '',
    discountType: row.discountType || 'percentage',
    value: row.value ?? null,
    endDate: toLocalDateTimeInput(row.endDate),
    productIds: (row.productIds || []).map(String),
    categoryIds: (row.targetIds || []).map(String),
  }
}

/** Persian problems, [] when it can be saved. */
export function validateFlashSale(f, now = new Date()) {
  const errors = []
  if (!(f.title || '').trim()) errors.push('عنوان فروش ویژه را وارد کنید')
  const value = Number(f.value)
  if (!(value > 0)) errors.push('مقدار تخفیف را وارد کنید (بزرگ‌تر از صفر)')
  else if (f.discountType === 'percentage' && value > 100) errors.push('درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد')
  if (f.isVisible) {
    if (!f.productIds.length && !f.categoryIds.length) errors.push('برای نمایش، حداقل یک محصول یا دسته‌بندی انتخاب کنید')
    if (f.endDate && new Date(f.endDate) <= now) errors.push('زمان پایان باید در آینده باشد')
  }
  return errors
}

export function buildFlashSalePayload(f) {
  return {
    isVisible: !!f.isVisible,
    title: f.title.trim(),
    subtitle: (f.subtitle || '').trim(),
    discountType: f.discountType,
    value: Number(f.value),
    endDate: f.endDate ? new Date(f.endDate).toISOString() : null,
    productIds: [...f.productIds],
    categoryIds: [...f.categoryIds],
  }
}

/** What the saved record means for visitors right now. */
export function flashSaleStatus(row, now = new Date()) {
  if (!row) return { live: false, text: 'هنوز فروش ویژه‌ای تنظیم نشده است' }
  if (row.endDate && new Date(row.endDate) <= now) return { live: false, text: 'زمان آن تمام شده و در سایت نمایش داده نمی‌شود' }
  if (row.isActive === false) return { live: false, text: 'خاموش است و در سایت نمایش داده نمی‌شود' }
  if (!(row.productIds || []).length && !(row.targetIds || []).length)
    return { live: false, text: 'محصولی در آن نیست و در سایت نمایش داده نمی‌شود' }
  return { live: true, text: 'در سایت نمایش داده می‌شود' }
}
