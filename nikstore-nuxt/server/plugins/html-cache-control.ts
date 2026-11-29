// Public pages are cached on the SERVER for 30s (routeRules in nuxt.config.ts). Nitro also tells
// browsers to keep that HTML — and each page's /_payload.json data file — for 30s, so after an admin
// change a visitor could keep seeing old data (and the admin, reloading to check, would think the
// change "did not apply"). Worse, the browser could pair fresh HTML with an older payload file.
// Browsers must revalidate instead — the ETag makes that a cheap 304 when nothing changed.
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('beforeResponse', (event) => {
    const type = String(getResponseHeader(event, 'content-type') ?? '')
    const isPayload = getRequestURL(event).pathname.endsWith('/_payload.json')
    if (type.includes('text/html') || isPayload) setResponseHeader(event, 'cache-control', 'no-cache')
  })
})
