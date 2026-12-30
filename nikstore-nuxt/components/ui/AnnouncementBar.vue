<template>
  <div
    v-if="bar && !closed"
    class="ann"
    :class="{ 'ann--pinned': pinned }"
    :style="{ background: bg, color: fg }"
    role="region"
    aria-label="اعلان"
  >
    <component :is="link ? NuxtLink : 'span'" :to="link || undefined" class="ann__text">{{ bar.text }}</component>
    <button type="button" class="ann__close" aria-label="بستن اعلان" @click="close">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </button>
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { safeColor, safeLink } from '~/utils/safeLink'
import { activeAnnouncement } from '~/utils/announcement'

// Admin → تنظیمات → نوار اعلان. Hidden unless switched on and it has text.
// `pinned` (home page): the bar stays at the top while the hero slides up over it.
defineProps({ pinned: { type: Boolean, default: false } })

const NuxtLink = resolveComponent('NuxtLink')
const { settings } = useSiteSettings()

const bar = computed(() => activeAnnouncement(settings.value))
const link = computed(() => safeLink(bar.value?.link))
const bg = computed(() => safeColor(bar.value?.bgColor, '#1A3620'))
const fg = computed(() => safeColor(bar.value?.textColor, '#FFFFFF'))

// A visitor who closes the bar does not see it again — until the admin changes its text.
// The choice lives in this browser. The saved text is compared before the first paint (inline
// script below) so a closed bar never flashes back on page load.
const KEY = 'nik-ann-closed'
const closed = useState('ann-closed', () => false)
onMounted(() => {
  try { closed.value = !!bar.value && localStorage.getItem(KEY) === bar.value.text } catch { /* storage blocked */ }
})
function close() {
  closed.value = true
  try { localStorage.setItem(KEY, bar.value.text) } catch { /* the bar just comes back next visit */ }
}

useHead({
  script: [{
    key: 'ann-closed',
    innerHTML: () => (bar.value
      ? `try{if(localStorage.getItem('${KEY}')===${JSON.stringify(bar.value.text).replace(/</g, '\\u003c')})document.documentElement.classList.add('ann-closed')}catch(e){}`
      : ''),
  }],
})
</script>

<style scoped>
.ann { position: relative; z-index: 5; padding: 9px 44px; text-align: center; font-size: 12.5px; font-weight: 700; line-height: 1.7; }
/* Home page: the bar sticks to the top behind everything; the hero, the icon row and the content
   sheet scroll up over it. Pure CSS (sticky), so it moves in step with the page with no script. */
.ann--pinned { position: sticky; top: 0; z-index: 0; }
.ann__text { color: inherit; text-decoration: none; }
.ann__close {
  position: absolute;
  inset-inline-end: 8px;
  top: 50%;
  transform: translateY(-50%);
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, .14);
  color: inherit;
  cursor: pointer;
}
.ann__close:hover { background: rgba(255, 255, 255, .26); }
:global(html.ann-closed) .ann { display: none; }
</style>
