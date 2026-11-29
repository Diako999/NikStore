<template>
  <Teleport to="body">
    <Transition name="sp">
      <div v-if="popup" class="sp" role="presentation" @click.self="close">
        <div ref="dialog" class="sp__card" role="dialog" aria-modal="true" :aria-label="popup.title || 'اعلان'" tabindex="-1" @keydown.esc="close">
          <button type="button" class="sp__x" aria-label="بستن" @click="close">×</button>
          <img v-if="popup.imageUrl" :src="popup.imageUrl" class="sp__img" alt="" loading="lazy">
          <h2 v-if="popup.title" class="sp__title">{{ popup.title }}</h2>
          <p v-if="popup.description" class="sp__desc">{{ popup.description }}</p>
          <NuxtLink v-if="popup.buttonText && link" :to="link" class="sp__btn" @click="close">{{ popup.buttonText }}</NuxtLink>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { markPopupShown, safePopupLink, shouldShowPopup } from '~/utils/popupSchedule'

// Admin-managed popup (Admin → پاپ‌آپ‌ها). Client-only: it depends on this visitor's storage,
// so it must not be part of the server-rendered (cached) HTML.
const route = useRoute()
const popup = ref(null)
const dialog = ref(null)
let timer = null
let opener = null

// Never interrupt checkout / sign-in.
const QUIET = /^\/(cart|checkout|order-placed|auth|user)(\/|$)/
const link = computed(() => safePopupLink(popup.value?.buttonLink))

function close() {
  popup.value = null
  opener?.focus?.()
}

onMounted(async () => {
  if (QUIET.test(route.path)) return
  let p = null
  try {
    const res = await $fetch('/api/v1/popups/active')
    p = res?.data ?? res
  } catch { return }
  const stores = { local: window.localStorage, session: window.sessionStorage }
  if (!shouldShowPopup(p, stores)) return
  const delay = Math.min(Math.max(Number(p.showDelay) || 0, 0), 30) * 1000
  timer = setTimeout(async () => {
    if (QUIET.test(route.path)) return
    opener = document.activeElement
    popup.value = p
    markPopupShown(p, stores)
    await nextTick()
    dialog.value?.focus()
  }, delay)
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<style scoped>
.sp { position: fixed; inset: 0; z-index: 200; display: flex; align-items: center; justify-content: center; padding: 24px; background: rgba(9, 15, 12, .55); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); }
.sp__card { position: relative; width: 100%; max-width: 360px; max-height: 86vh; overflow-y: auto; padding: 22px; border-radius: 22px; text-align: center; color: var(--text-primary); background: var(--glass-strong, var(--glass)); border: 1px solid var(--glass-border); backdrop-filter: blur(22px) saturate(160%); -webkit-backdrop-filter: blur(22px) saturate(160%); box-shadow: 0 30px 70px rgba(0, 0, 0, .4); outline: none; }
.sp__x { position: absolute; inset-block-start: 10px; inset-inline-start: 10px; width: 34px; height: 34px; border-radius: 50%; font-size: 22px; line-height: 1; color: var(--text-secondary); background: var(--glass); border: 1px solid var(--glass-border); cursor: pointer; }
.sp__img { width: 100%; max-height: 190px; object-fit: cover; border-radius: 14px; margin-block: 18px 14px; }
.sp__title { margin: 22px 0 8px; font-size: 18px; font-weight: 800; }
.sp__img + .sp__title { margin-top: 0; }
.sp__desc { margin: 0 0 16px; font-size: 13.5px; line-height: 1.9; color: var(--text-secondary); white-space: pre-line; }
.sp__btn { display: inline-block; padding: 11px 22px; border-radius: 999px; font-size: 13px; font-weight: 700; text-decoration: none; color: #fff; background: var(--brand-dark); }
.sp-enter-active, .sp-leave-active { transition: opacity .25s ease; }
.sp-enter-active .sp__card, .sp-leave-active .sp__card { transition: transform .25s ease; }
.sp-enter-from, .sp-leave-to { opacity: 0; }
.sp-enter-from .sp__card, .sp-leave-to .sp__card { transform: translateY(18px) scale(.97); }
@media (prefers-reduced-motion: reduce) { .sp-enter-active, .sp-leave-active, .sp-enter-active .sp__card, .sp-leave-active .sp__card { transition: none; } }
</style>
