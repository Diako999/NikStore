<template>
  <footer class="footer" :class="{ 'footer--flush': route.path === '/' }">
    <div class="footer__brand">
      <img :src="logoSrc" :alt="settings.siteName" class="footer__logo" />
      <p v-if="settings.footerTagline || settings.tagline" class="footer__tagline">
        {{ settings.footerTagline || settings.tagline }}
      </p>
    </div>

    <nav v-if="footerLinks.length" class="footer__links">
      <NuxtLink v-for="link in footerLinks" :key="link.url" :to="link.url">
        {{ link.label }}
      </NuxtLink>
    </nav>

    <div v-if="contact.length" class="footer__contact">
      <template v-for="c in contact" :key="c.key">
        <a v-if="c.href" :href="c.href" :target="c.external ? '_blank' : undefined" rel="noopener noreferrer">{{ c.text }}</a>
        <span v-else>{{ c.text }}</span>
      </template>
    </div>

    <div v-if="socialLinks.length" class="footer__social">
      <a v-for="s in socialLinks" :key="s.key" :href="s.url" target="_blank" rel="noopener noreferrer">
        {{ s.label }}
      </a>
    </div>

    <p class="footer__copyright">
      {{ settings.footerCopyright || `تمامی حقوق برای ${settings.siteName} محفوظ است` }}
    </p>
  </footer>
</template>

<script setup>
import { computed } from 'vue'
import { safeLink, telHref } from '~/utils/safeLink'

const route = useRoute()
const { settings } = useSiteSettings()
const { mode } = useTheme()
const defaultLogo = computed(() => (mode.value === 'light' ? '/images/logo-dark.png' : '/images/logo-white.png'))
// A custom logo from the admin (https URL or an /uploads path) replaces the built-in one.
const logoSrc = computed(() => safeLink(settings.value.logoUrl) || defaultLogo.value)

// Contact details from the admin: landline, mobiles, e-mail, addresses (with an optional map link).
const contact = computed(() => {
  const s = settings.value
  const out = []
  if (s.phone) out.push({ key: 'phone', text: `تلفن: ${s.phone}`, href: telHref(s.phone) })
  ;(s.mobiles ?? []).filter(Boolean).forEach((m, i) => out.push({ key: `m${i}`, text: `موبایل: ${m}`, href: telHref(m) }))
  if (s.email) out.push({ key: 'email', text: s.email, href: `mailto:${s.email}` })
  if (s.address) out.push({ key: 'address', text: s.address, href: null })
  ;(s.addresses ?? []).filter((a) => a?.text).forEach((a, i) => {
    const maps = safeLink(a.mapsUrl)
    out.push({ key: `a${i}`, text: a.text, href: maps, external: !!maps && maps.startsWith('http') })
  })
  return out
})

// Links chosen by the admin in Settings win. With none set, the footer lists the published CMS
// pages (About, Contact, Terms, Privacy …) so visitors can always reach them.
const { data: cmsPages } = await useAsyncData(
  'footer-pages',
  () => $fetch('/api/v1/pages').catch(() => null),
  { transform: (r) => (Array.isArray(r?.data) ? r.data : []) },
)
const footerLinks = computed(() => {
  const custom = settings.value.footerLinks?.filter((l) => l.label && l.url) ?? []
  if (custom.length) return custom
  return (cmsPages.value ?? [])
    .filter((p) => p.slug && p.title && (!p.status || p.status === 'published'))
    .map((p) => ({ label: p.title, url: `/pages/${p.slug}` }))
})

const SOCIAL_LABELS = {
  instagram: 'اینستاگرام',
  telegram: 'تلگرام',
  twitter: 'ایکس',
  whatsapp: 'واتس‌اپ',
  linkedin: 'لینکدین',
  youtube: 'یوتیوب',
}
const socialLinks = computed(() => {
  const social = settings.value.social ?? {}
  return Object.entries(SOCIAL_LABELS)
    .filter(([key]) => social[key])
    .map(([key, label]) => ({ key, label, url: safeLink(social[key]) }))
    .filter((s) => s.url)
})
</script>

<style scoped>
.footer {
  padding: 36px 18px calc(106px + 16px);
  margin-top: 32px; /* breathing room between the last card/section and the footer */
  margin-bottom: -106px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  text-align: center;
  border-radius: 0;
  /* no dividing line: the footer fades in from whatever is above it */
  background: linear-gradient(to bottom, transparent, var(--glass) 72px);
}
/* Home page: the content sheet runs straight into the footer, so start from the sheet's own tone. */
.footer--flush {
  margin-top: 0;
  padding-top: 0; /* the sheet's bottom padding is already the standard gap */
  background: linear-gradient(to bottom, var(--glass-strong), var(--glass) 96px);
  /* same colour boost as the sheet above (no blur: a second blur layer leaves a faint edge) */
  backdrop-filter: saturate(160%);
  -webkit-backdrop-filter: saturate(160%);
}

.footer__contact { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 12.5px; line-height: 1.9; color: var(--text-secondary); }
.footer__contact a { color: inherit; text-decoration: none; }
.footer__brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.footer__logo {
  height: 24px;
  width: auto;
}
.footer__tagline {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 1px;
}

.footer__links {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 14px;
}
.footer__links a {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}
.footer__links a:hover {
  color: var(--brand-light);
}

.footer__social {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
}
.footer__social a {
  font-size: 12px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 999px;
  color: var(--text-primary);
  background: var(--glass-strong);
  border: 1px solid var(--glass-border);
}

.footer__copyright {
  font-size: 12px;
  color: var(--text-disabled, var(--text-secondary));
}
</style>
