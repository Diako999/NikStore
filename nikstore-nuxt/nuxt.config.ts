export default defineNuxtConfig({
  devtools: { enabled: true },

  devServer: {
    port: 3005,
  },

  modules: [
    '@pinia/nuxt',
    '@nuxtjs/tailwindcss',
  ],

  runtimeConfig: {
    apiInternalUrl: process.env.API_INTERNAL_URL || 'http://localhost:3001',
    public: {
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'https://nikstore.ir',
      apiBaseUrl: '/api/v1',
    },
  },

  app: {
    head: {
      htmlAttrs: { lang: 'fa', dir: 'rtl' },
      charset: 'utf-8',
      // maximum-scale/user-scalable lock page zoom (the product photo viewer zooms its own image).
      viewport: 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no',
      meta: [
        { name: 'theme-color', content: '#0B1310' },
        { name: 'application-name', content: 'نیک' },
        { name: 'format-detection', content: 'telephone=no' },
      ],
      link: [
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    },
  },

  // Hybrid rendering: public pages are cached for 30s (maxAge, NOT stale-while-revalidate: SWR hands
  // the first visitor after expiry an arbitrarily old copy — stale prices, old banners — and only
  // then refreshes it). Private/CSR-only routes listed
  // for when they exist — /api, /uploads, /socket.io are proxied at request
  // time via server/middleware/proxy.ts, not baked in here.
  routeRules: {
    '/': { cache: { maxAge: 30, swr: false } },
    '/products': { cache: { maxAge: 30, swr: false } },
    '/special-offer': { cache: { maxAge: 30, swr: false } },
    '/category': { cache: { maxAge: 30, swr: false } },
    '/category/**': { cache: { maxAge: 30, swr: false } },
    '/product/**': { cache: { maxAge: 30, swr: false } },
    '/blog/**': { cache: { maxAge: 30, swr: false } },
    '/pages/**': { cache: { maxAge: 30, swr: false } },
    // Short, guessable addresses for the standard CMS pages.
    '/about': { redirect: { to: '/pages/about', statusCode: 301 } },
    '/about-us': { redirect: { to: '/pages/about', statusCode: 301 } },
    '/contact': { redirect: { to: '/pages/contact', statusCode: 301 } },
    '/contact-us': { redirect: { to: '/pages/contact', statusCode: 301 } },
    '/terms': { redirect: { to: '/pages/terms', statusCode: 301 } },
    '/privacy': { redirect: { to: '/pages/privacy', statusCode: 301 } },
    '/search': { ssr: false },
    '/auth/**': { ssr: false },
    '/cart': { ssr: false },
    '/checkout': { ssr: false },
    '/order-placed': { ssr: false },
    '/my-orders/**': { ssr: false },
    '/my-orders': { ssr: false },
    '/user/**': { ssr: false },
  },

  tailwindcss: {
    configPath: '~/tailwind.config.js',
    cssPath: '~/assets/styles/main.css',
  },

  pinia: {
    storesDirs: ['./stores/**'],
  },

  compatibilityDate: '2025-01-01',
})
