// Serves /sitemap.xml at the site root (where search engines look for it). The URL list comes from
// the backend, which knows the products/categories/posts; its hard-coded base address is replaced
// with this site's real address (NUXT_PUBLIC_SITE_URL).
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const api = String(config.apiInternalUrl).replace(/\/$/, '')
  const siteUrl = String(config.public.siteUrl).replace(/\/$/, '')

  let xml: string
  try {
    xml = await $fetch<string>(`${api}/api/v1/sitemap.xml`, { responseType: 'text' })
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'Sitemap unavailable' })
  }

  setResponseHeader(event, 'content-type', 'application/xml; charset=utf-8')
  setResponseHeader(event, 'cache-control', 'public, max-age=600')
  return xml.replaceAll('https://nikstore.ir', siteUrl)
})
