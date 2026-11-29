// Links typed into the admin panel end up in href attributes on the storefront. Only a path on
// this site ("/products", not protocol-relative "//host") or an https URL is allowed; anything
// else (javascript:, data:, http:) is dropped.
const SAFE = /^(\/(?!\/)\S*|https:\/\/\S+)$/

export function safeLink(value, fallback = null) {
  if (typeof value !== 'string') return fallback
  const v = value.trim()
  return SAFE.test(v) ? v : fallback
}

/** A CSS hex colour (#RGB / #RRGGBB / #RRGGBBAA) or null — never raw admin text inside a style. */
export function safeColor(value, fallback = null) {
  return typeof value === 'string' && /^#[0-9a-f]{3,8}$/i.test(value.trim()) ? value.trim() : fallback
}

/** tel: href from a phone number typed in any style; null when there are no digits. */
export function telHref(value) {
  const digits = String(value ?? '').replace(/[^\d+]/g, '')
  return digits.replace(/\D/g, '').length >= 5 ? `tel:${digits}` : null
}
