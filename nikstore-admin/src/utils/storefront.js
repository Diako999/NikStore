// Where the public storefront lives, so the admin can link to what a customer sees.
//  - VITE_STOREFRONT_URL wins if set at build time.
//  - Production: the admin is served from `admin.<domain>` and the shop from `<domain>`.
//  - Local dev: the admin is on :4000 and the Nuxt storefront on :3005.
export function storefrontOrigin(loc = globalThis.location, envUrl = import.meta.env?.VITE_STOREFRONT_URL) {
  if (envUrl) return String(envUrl).replace(/\/+$/, '')
  if (!loc) return ''
  const { protocol, hostname } = loc
  if (hostname === 'localhost' || hostname === '127.0.0.1') return `${protocol}//${hostname}:3005`
  return `${protocol}//${hostname.replace(/^admin\./, '')}`
}

/** Public product page for a product slug, or '' when there is no slug. */
export function storefrontProductUrl(slug, loc, envUrl) {
  if (!slug) return ''
  return `${storefrontOrigin(loc, envUrl)}/product/${encodeURIComponent(slug)}`
}
