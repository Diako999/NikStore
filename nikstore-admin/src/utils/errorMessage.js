// Turns an axios error into one short Persian sentence an admin can act on.
// The API returns class-validator messages in English ("description must be shorter than or
// equal to 300 characters"); those are translated here so a failed save is understandable.

const FIELD_LABELS = {
  name: 'نام', title: 'عنوان', description: 'توضیحات', logo: 'لوگو', slug: 'نامک',
  value: 'مقدار', code: 'کد', phone: 'شماره موبایل', password: 'رمز عبور', email: 'ایمیل',
  eyebrow: 'برچسب بالا', subtitle: 'زیرعنوان', cta: 'متن دکمه', ctaLink: 'لینک دکمه',
  imageUrl: 'تصویر', price: 'قیمت', stock: 'موجودی', sku: 'کد کالا', content: 'متن',
  startDate: 'تاریخ شروع', endDate: 'تاریخ پایان', targetIds: 'موارد شمول', brandIds: 'برندها',
  maxDiscountAmount: 'سقف تخفیف', minOrderAmount: 'حداقل مبلغ سفارش', hex: 'کد رنگ',
}

const label = (field) => FIELD_LABELS[field] || field

// Plain English messages the server or its libraries can return outside of field validation.
const KNOWN_ENGLISH = [
  [/file too large|payload too large|request entity too large/i, 'حجم فایل بیش از حد مجاز است (حداکثر ۵ مگابایت)'],
  [/too many requests|throttler/i, 'تعداد درخواست‌ها زیاد است؛ کمی صبر کنید و دوباره تلاش کنید'],
  [/^unauthorized/i, 'نشست شما منقضی شده است؛ دوباره وارد شوید'],
  [/^forbidden/i, 'شما دسترسی انجام این کار را ندارید'],
  [/not found/i, 'مورد درخواستی پیدا نشد'],
  [/unexpected field/i, 'فایل ارسالی معتبر نیست'],
  [/internal server error/i, 'خطای داخلی سرور؛ کمی بعد دوباره تلاش کنید'],
]

export function translateValidationMessage(msg) {
  if (typeof msg !== 'string') return ''
  // Messages that are already Persian (custom messages from the API) pass through untouched.
  if (/[؀-ۿ]/.test(msg)) return msg
  for (const [pattern, fa] of KNOWN_ENGLISH) if (pattern.test(msg)) return fa

  const field = msg.split(' ')[0]
  let m
  if ((m = msg.match(/must be shorter than or equal to (\d+) characters/)))
    return `«${label(field)}» نباید بیشتر از ${m[1]} کاراکتر باشد`
  if ((m = msg.match(/must be longer than or equal to (\d+) characters/)))
    return `«${label(field)}» نباید کمتر از ${m[1]} کاراکتر باشد`
  if (/should not be empty/.test(msg)) return `«${label(field)}» الزامی است`
  if ((m = msg.match(/must not be less than (\d+)/))) return `«${label(field)}» نباید کمتر از ${m[1]} باشد`
  if ((m = msg.match(/must not be greater than (\d+)/))) return `«${label(field)}» نباید بیشتر از ${m[1]} باشد`
  if (/should not exist/.test(msg)) return `فیلد ناشناخته «${field.replace('property', '').trim() || msg.split(' ')[1]}» ارسال شد`
  if (/must be a (string|number|boolean|array)|must be an? (valid|ISO|mongodb|url)/i.test(msg))
    return `«${label(field)}» نامعتبر است`
  return msg
}

export function errorMessage(error) {
  const res = error?.response
  if (res) {
    const m = res.data?.message
    if (Array.isArray(m)) {
      const parts = [...new Set(m.map(translateValidationMessage).filter(Boolean))]
      if (parts.length) return parts.slice(0, 3).join('، ')
    } else if (typeof m === 'string' && m) {
      return translateValidationMessage(m)
    }
    if (res.status === 413) return 'حجم فایل یا درخواست بیش از حد مجاز است'
    if (res.status === 403) return 'شما دسترسی انجام این کار را ندارید'
    if (res.status === 404) return 'مورد درخواستی پیدا نشد'
    if (res.status === 429) return 'تعداد درخواست‌ها زیاد است؛ کمی صبر کنید'
    return `خطای سرور (${res.status})`
  }
  if (error?.code === 'ECONNABORTED') return 'پاسخی از سرور دریافت نشد؛ دوباره تلاش کنید'
  return 'ارتباط با سرور برقرار نشد'
}
