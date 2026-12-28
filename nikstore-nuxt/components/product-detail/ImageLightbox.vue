<template>
  <Teleport to="body">
    <Transition name="lb">
      <div
        v-if="open"
        ref="rootRef"
        class="lb"
        role="dialog"
        aria-modal="true"
        :aria-label="alt || 'تصویر محصول'"
        tabindex="-1"
        @keydown="onKeydown"
      >
        <div class="lb__bar">
          <button ref="closeRef" type="button" class="lb__btn" aria-label="بستن" @click="close">
            <AppIcon name="close" :size="20" :stroke-width="2" />
          </button>
          <span v-if="images.length > 1" class="lb__count">
            {{ toPersianDigits(index + 1) }} / {{ toPersianDigits(images.length) }}
          </span>
        </div>

        <div
          ref="stageRef"
          class="lb__stage"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
          @wheel.prevent="onWheel"
          @dblclick.prevent="onDoubleClick"
        >
          <img
            ref="imgRef"
            class="lb__img"
            :class="{ 'lb__img--animate': animate }"
            :src="images[index]"
            :alt="alt"
            draggable="false"
            :style="{ transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})` }"
            @load="onImageLoad"
          >
        </div>

        <template v-if="images.length > 1">
          <button type="button" class="lb__nav lb__nav--prev" aria-label="تصویر قبلی" :disabled="index === 0" @click="go(-1)">
            <AppIcon name="chevron-right" :size="22" :stroke-width="2" />
          </button>
          <button type="button" class="lb__nav lb__nav--next" aria-label="تصویر بعدی" :disabled="index === images.length - 1" @click="go(1)">
            <AppIcon name="chevron-left" :size="22" :stroke-width="2" />
          </button>
        </template>

        <div class="lb__zoom" role="group" aria-label="بزرگ‌نمایی">
          <button type="button" class="lb__btn" aria-label="کوچک‌نمایی" :disabled="view.scale <= MIN_SCALE" @click="step(1 / 1.5)">
            <AppIcon name="minus" :size="18" :stroke-width="2" />
          </button>
          <button type="button" class="lb__pct" aria-label="بازنشانی بزرگ‌نمایی" :disabled="view.scale <= MIN_SCALE" @click="reset">
            {{ toPersianDigits(Math.round(view.scale * 100)) }}٪
          </button>
          <button type="button" class="lb__btn" aria-label="بزرگ‌نمایی" :disabled="view.scale >= MAX_SCALE" @click="step(1.5)">
            <AppIcon name="plus" :size="18" :stroke-width="2" />
          </button>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
// Full-screen product image viewer: pinch, wheel, double-tap/click and the +/- buttons zoom;
// drag pans a zoomed image; swipe, arrows and the arrow keys move between photos.
// The rest of the site has page zoom locked (see plugins/no-zoom.client.ts) — this is the one
// place where zooming is allowed, and it is done here, on the image only.
import { nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import AppIcon from '~/components/icons/AppIcon.vue'
import { toPersianDigits } from '~/utils/format'
import {
  IDENTITY, MAX_SCALE, MIN_SCALE, clampView, distance, toggleZoom, zoomAt,
} from '~/utils/zoomMath'

const props = defineProps({
  open: { type: Boolean, default: false },
  images: { type: Array, default: () => [] },
  startIndex: { type: Number, default: 0 },
  alt: { type: String, default: '' },
})
const emit = defineEmits(['close'])

const rootRef = ref(null)
const stageRef = ref(null)
const imgRef = ref(null)
const closeRef = ref(null)

const index = ref(0)
const view = reactive({ ...IDENTITY })
const animate = ref(false) // smooth only for button/double-tap zoom, never while a finger is dragging

const pointers = new Map()
let gesture = null // { type: 'pan'|'pinch', ... }
let swipeStart = null
let lastTap = { t: 0, x: 0, y: 0 }
let lastToggleAt = 0 // a touch double-tap can also raise `dblclick`; only one of the two may act
let previouslyFocused = null

function sizes() {
  const stage = stageRef.value
  const img = imgRef.value
  if (!stage || !img) return null
  return {
    stage: { w: stage.clientWidth, h: stage.clientHeight },
    img: { w: img.offsetWidth, h: img.offsetHeight },
  }
}

function apply(next, smooth = false) {
  const s = sizes()
  const v = s ? clampView(next, s.stage, s.img) : next
  animate.value = smooth
  view.scale = v.scale
  view.x = v.x
  view.y = v.y
}

function centerOf(clientX, clientY) {
  const r = stageRef.value.getBoundingClientRect()
  return { x: clientX - (r.left + r.width / 2), y: clientY - (r.top + r.height / 2) }
}

function reset() { apply({ ...IDENTITY }, true) }
function step(factor) { apply(zoomAt(view, view.scale * factor), true) }

function go(delta) {
  const next = index.value + delta
  if (next < 0 || next >= props.images.length) return
  index.value = next
  apply({ ...IDENTITY })
}

function close() { emit('close', index.value) }

// ── pointer gestures ─────────────────────────────────────────────
function onPointerDown(e) {
  if (e.pointerType === 'mouse' && e.button !== 0) return
  stageRef.value.setPointerCapture?.(e.pointerId)
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  animate.value = false

  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()]
    gesture = { type: 'pinch', startDist: distance(a, b), startView: { ...view } }
    swipeStart = null
  } else if (pointers.size === 1) {
    gesture = { type: 'pan', startX: e.clientX, startY: e.clientY, startView: { ...view } }
    swipeStart = { x: e.clientX, y: e.clientY, t: Date.now() }
  }
}

function onPointerMove(e) {
  if (!pointers.has(e.pointerId)) return
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (!gesture) return

  if (gesture.type === 'pinch' && pointers.size >= 2) {
    const [a, b] = [...pointers.values()]
    const mid = centerOf((a.x + b.x) / 2, (a.y + b.y) / 2)
    const ratio = distance(a, b) / (gesture.startDist || 1)
    apply(zoomAt(gesture.startView, gesture.startView.scale * ratio, mid.x, mid.y))
  } else if (gesture.type === 'pan' && view.scale > MIN_SCALE) {
    apply({
      scale: view.scale,
      x: gesture.startView.x + (e.clientX - gesture.startX),
      y: gesture.startView.y + (e.clientY - gesture.startY),
    })
  }
}

function onPointerUp(e) {
  const wasSingle = pointers.size === 1
  pointers.delete(e.pointerId)

  if (gesture?.type === 'pinch') {
    // one finger left on the glass: carry on as a pan from where it is now
    const rest = [...pointers.values()][0]
    gesture = rest ? { type: 'pan', startX: rest.x, startY: rest.y, startView: { ...view } } : null
    swipeStart = null
    return
  }
  gesture = null
  if (!wasSingle || !swipeStart) return

  const dx = e.clientX - swipeStart.x
  const dy = e.clientY - swipeStart.y
  const moved = Math.hypot(dx, dy)
  const start = swipeStart
  swipeStart = null

  if (view.scale <= MIN_SCALE + 0.01 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    // RTL: the next photo is to the left, so a swipe left goes forward.
    go(dx < 0 ? 1 : -1)
    return
  }

  // Double-tap (touch emits no dblclick once page zoom is locked, so detect it here).
  if (e.pointerType !== 'mouse' && moved < 10 && Date.now() - start.t < 300) {
    const now = Date.now()
    if (now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
      const c = centerOf(e.clientX, e.clientY)
      lastToggleAt = now
      apply(toggleZoom(view, c.x, c.y), true)
      lastTap = { t: 0, x: 0, y: 0 }
    } else {
      lastTap = { t: now, x: e.clientX, y: e.clientY }
    }
  }
}

function onDoubleClick(e) {
  if (Date.now() - lastToggleAt < 600) return // already handled by the touch double-tap
  lastToggleAt = Date.now()
  const c = centerOf(e.clientX, e.clientY)
  apply(toggleZoom(view, c.x, c.y), true)
}

function onWheel(e) {
  const c = centerOf(e.clientX, e.clientY)
  const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018))
  apply(zoomAt(view, view.scale * factor, c.x, c.y))
}

function onKeydown(e) {
  if (e.key === 'Escape') { e.preventDefault(); close() }
  else if (e.key === '+' || e.key === '=') { e.preventDefault(); step(1.5) }
  else if (e.key === '-' || e.key === '_') { e.preventDefault(); step(1 / 1.5) }
  else if (e.key === '0') { e.preventDefault(); reset() }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); go(1) } // RTL: left = forward
  else if (e.key === 'ArrowRight') { e.preventDefault(); go(-1) }
}

function onImageLoad() { apply(view) } // re-clamp once the real size is known

// ── open / close housekeeping ────────────────────────────────────
function lockScroll(lock) {
  document.documentElement.style.overflow = lock ? 'hidden' : ''
}

watch(() => props.open, async (isOpen) => {
  if (isOpen) {
    index.value = Math.min(Math.max(props.startIndex, 0), Math.max(props.images.length - 1, 0))
    apply({ ...IDENTITY })
    pointers.clear()
    gesture = null
    previouslyFocused = document.activeElement
    lockScroll(true)
    await nextTick()
    closeRef.value?.focus()
  } else {
    lockScroll(false)
    previouslyFocused?.focus?.()
  }
})

onBeforeUnmount(() => lockScroll(false))
</script>

<style scoped>
.lb {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(8, 12, 10, .94);
  color: #fff;
  outline: none;
  overscroll-behavior: contain;
}

.lb__stage {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  /* this element handles every gesture itself, so the browser must not scroll or page-zoom it */
  touch-action: none;
  cursor: zoom-in;
  user-select: none;
  -webkit-user-select: none;
}
.lb__img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  will-change: transform;
  user-select: none;
  -webkit-user-drag: none;
  pointer-events: none;
}
.lb__img--animate { transition: transform .22s ease; }

.lb__bar {
  position: absolute;
  top: 0;
  inset-inline: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: max(14px, env(safe-area-inset-top)) 14px 14px;
  pointer-events: none;
}
.lb__bar > * { pointer-events: auto; }
.lb__count {
  font-size: 13px;
  font-weight: 700;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, .14);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}

.lb__btn,
.lb__nav,
.lb__pct {
  color: #fff;
  background: rgba(255, 255, 255, .14);
  border: 1px solid rgba(255, 255, 255, .22);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  cursor: pointer;
}
.lb__btn,
.lb__nav {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.lb__btn:disabled,
.lb__nav:disabled,
.lb__pct:disabled { opacity: .4; cursor: default; }
.lb__btn:focus-visible,
.lb__nav:focus-visible,
.lb__pct:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }

.lb__nav {
  position: absolute;
  top: 50%;
  translate: 0 -50%;
  z-index: 2;
}
/* RTL: the previous photo is on the right (inline-start), the next on the left (inline-end) */
.lb__nav--prev { inset-inline-start: 12px; }
.lb__nav--next { inset-inline-end: 12px; }

.lb__zoom {
  position: absolute;
  bottom: max(18px, env(safe-area-inset-bottom));
  inset-inline: 0;
  margin-inline: auto;
  width: max-content;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, .1);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}
.lb__zoom .lb__btn { width: 38px; height: 38px; }
.lb__pct {
  min-width: 58px;
  height: 34px;
  padding: 0 10px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 700;
  font-family: inherit;
}

.lb-enter-active,
.lb-leave-active { transition: opacity .18s ease; }
.lb-enter-from,
.lb-leave-to { opacity: 0; }

@media (prefers-reduced-motion: reduce) {
  .lb-enter-active,
  .lb-leave-active,
  .lb__img--animate { transition: none; }
}
</style>
