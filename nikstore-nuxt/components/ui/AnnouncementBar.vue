<template>
  <component
    :is="link ? NuxtLink : 'div'"
    v-if="bar"
    :to="link || undefined"
    class="ann"
    :style="{ background: bg, color: fg }"
    role="region"
    aria-label="اعلان"
  >
    {{ bar.text }}
  </component>
</template>

<script setup>
import { computed } from 'vue'
import { safeColor, safeLink } from '~/utils/safeLink'

// Admin → تنظیمات → نوار اعلان. Hidden unless switched on and it has text.
const NuxtLink = resolveComponent('NuxtLink')
const { settings } = useSiteSettings()

const bar = computed(() => {
  const b = settings.value?.announcementBar
  return b?.isActive && (b.text || '').trim() ? { ...b, text: b.text.trim() } : null
})
const link = computed(() => safeLink(bar.value?.link))
const bg = computed(() => safeColor(bar.value?.bgColor, '#1A3620'))
const fg = computed(() => safeColor(bar.value?.textColor, '#FFFFFF'))
</script>

<style scoped>
.ann { display: block; padding: 9px 16px; text-align: center; font-size: 12.5px; font-weight: 700; line-height: 1.7; text-decoration: none; }
</style>
