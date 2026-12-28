<template>
  <div class="gallery">
    <div class="gallery__main">
      <div ref="trackRef" class="gallery__track" @scroll="onScroll">
        <div v-for="(img, i) in images" :key="i" class="gallery__slide">
          <button
            v-if="img"
            type="button"
            class="gallery__zoom"
            :aria-label="`بزرگ‌نمایی تصویر ${i + 1}`"
            @click="openViewer(i)"
          >
            <img :src="img" :alt="alt" loading="lazy" draggable="false">
          </button>
          <div v-else class="gallery__fallback" />
        </div>
      </div>

      <div v-if="images.length > 1" class="gallery__dots">
        <span v-for="(img, i) in images" :key="i" class="gallery__dot" :class="{ 'gallery__dot--active': i === active }" />
      </div>
    </div>

    <div v-if="images.length > 1" class="gallery__thumbs">
      <button
        v-for="(img, i) in images"
        :key="i"
        type="button"
        class="gallery__thumb"
        :class="{ 'gallery__thumb--active': i === active }"
        @click="scrollTo(i)"
      >
        <img v-if="img" :src="img" :alt="alt" loading="lazy">
        <div v-else class="gallery__fallback" />
      </button>
    </div>

    <ImageLightbox
      :open="viewerOpen"
      :images="viewerImages"
      :start-index="viewerStart"
      :alt="alt"
      @close="closeViewer"
    />
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import ImageLightbox from '~/components/product-detail/ImageLightbox.vue'

const props = defineProps({
  images: { type: Array, default: () => [] },
  alt: { type: String, default: '' },
})

const trackRef = ref(null)
const active = ref(0)

// In RTL, scrollLeft is 0 at the start and goes negative — so use its magnitude
// for the index and its sign for the scroll target.
function dirSign(el) {
  return getComputedStyle(el).direction === 'rtl' ? -1 : 1
}

function onScroll() {
  const el = trackRef.value
  if (!el || !el.clientWidth) return
  const idx = Math.round(Math.abs(el.scrollLeft) / el.clientWidth)
  active.value = Math.min(Math.max(idx, 0), props.images.length - 1)
}

function scrollTo(i) {
  const el = trackRef.value
  if (!el) return
  el.scrollTo({ left: dirSign(el) * el.clientWidth * i, behavior: 'smooth' })
  active.value = i
}

// Tapping a photo opens it full screen, where it can be zoomed (the page itself can't be).
const viewerOpen = ref(false)
const viewerStart = ref(0)
// the fallback (no image) slides can't be viewed, so index into the real ones only
const viewerImages = computed(() => props.images.filter(Boolean))

function openViewer(i) {
  viewerStart.value = props.images.slice(0, i).filter(Boolean).length
  viewerOpen.value = true
}

function closeViewer(lastIndex) {
  viewerOpen.value = false
  // bring the page gallery to the photo that was being looked at
  const real = props.images.map((img, i) => (img ? i : -1)).filter((i) => i >= 0)
  if (Number.isInteger(lastIndex) && real[lastIndex] !== undefined) scrollTo(real[lastIndex])
}

// Reset to the first slide when the image set changes (e.g. variant switch)
watch(() => props.images, () => {
  active.value = 0
  if (trackRef.value) trackRef.value.scrollLeft = 0
})
</script>

<style scoped>
.gallery__main {
  position: relative;
  border-radius: 22px;
  overflow: hidden;
  border: 1px solid var(--glass-border);
  background: var(--glass);
}

.gallery__track {
  display: flex;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}
.gallery__track::-webkit-scrollbar { display: none; }

.gallery__slide {
  flex: 0 0 100%;
  scroll-snap-align: start;
  aspect-ratio: 1 / 1.05;
}
.gallery__slide img { width: 100%; height: 100%; object-fit: cover; }
.gallery__zoom {
  display: block;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: none;
  cursor: zoom-in;
}
.gallery__zoom:focus-visible { outline: 2px solid var(--brand-light); outline-offset: -3px; }
.gallery__fallback {
  width: 100%;
  height: 100%;
  background: radial-gradient(120% 120% at 30% 20%, #A9C9B4 0%, #3D8B52 55%, #0F1A13 100%);
}

.gallery__dots {
  position: absolute;
  bottom: 10px;
  inset-inline: 0;
  display: flex;
  justify-content: center;
  gap: 5px;
}
.gallery__dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: rgba(255, 255, 255, .45);
}
.gallery__dot--active { background: #fff; width: 14px; border-radius: 3px; }

.gallery__thumbs {
  display: flex;
  gap: 8px;
  margin-top: 10px;
  overflow-x: auto;
  scrollbar-width: none;
}
.gallery__thumbs::-webkit-scrollbar { display: none; }
.gallery__thumb {
  flex: 0 0 56px;
  width: 56px;
  height: 56px;
  border-radius: 12px;
  overflow: hidden;
  border: 1.5px solid transparent;
}
.gallery__thumb--active { border-color: var(--brand-light); }
.gallery__thumb img { width: 100%; height: 100%; object-fit: cover; }
</style>
