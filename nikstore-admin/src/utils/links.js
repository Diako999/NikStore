// Links entered in Settings end up on the public site. Allowed: a path on the site ("/uploads/x.webp",
// not protocol-relative "//host") or an https URL. Empty is fine.
const SAFE = /^(\/(?!\/)\S*|https:\/\/\S+)$/

export const isSafeLink = (v) => !v || SAFE.test(String(v).trim())
export const isHexColor = (v) => !v || /^#[0-9A-Fa-f]{6}$/.test(String(v).trim())

/** Returns the first problem found in the settings form as a Persian sentence, or ''. */
export function validateSettingsLinks(form) {
  const bad = (label) => `${label} باید با https:// یا / شروع شود`
  const checks = [
    [form.logoUrl, 'آدرس لوگو'], [form.faviconUrl, 'آدرس فاویکون'], [form.ogImage, 'تصویر Open Graph'],
    [form.heroImageDark, 'تصویر هیرو (تیره)'], [form.heroImageLight, 'تصویر هیرو (روشن)'],
    [form.announcementBar?.link, 'لینک نوار اعلان'],
  ]
  const social = { instagram: 'اینستاگرام', telegram: 'تلگرام', twitter: 'ایکس', whatsapp: 'واتس‌اپ', linkedin: 'لینکدین', youtube: 'یوتیوب' }
  for (const [k, label] of Object.entries(social)) {
    const v = form.social?.[k]
    if (v && !/^https:\/\/\S+$/.test(String(v).trim())) return `لینک ${label} باید با https:// شروع شود (مثلاً https://instagram.com/نام_صفحه)`
  }
  for (const [v, label] of checks) if (!isSafeLink(v)) return bad(label)
  for (const a of form.addresses ?? []) if (!isSafeLink(a?.mapsUrl)) return bad('لینک نقشه')
  for (const l of form.footerLinks ?? []) if (l?.url && !isSafeLink(l.url)) return bad('لینک فوتر')
  if (!isHexColor(form.announcementBar?.bgColor) || !isHexColor(form.announcementBar?.textColor))
    return 'رنگ نوار اعلان باید به شکل #RRGGBB باشد (مثلاً #1A3620)'
  return ''
}
