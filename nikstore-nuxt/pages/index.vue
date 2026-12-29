<template>
  <div ref="rootEl" :style="{ '--ann-offset': (annActive ? 39 : 0) + 'px' }">
    <!-- Hero spacer — reserves the fixed hero's height in normal document
         flow so the page has room to scroll before .sheet catches up to it. -->
    <div class="hero-spacer" aria-hidden="true" />

    <!-- Hero — fixed to the viewport; .sheet scrolls up and over it -->
    <HeroBanner
      class="home-hero"
      :image-dark="heroImageDark"
      :image-light="heroImageLight"
      position-dark="50% 15%"
      position-light="50% 40%"
      :mode="mode"
    >
      <div class="hero-copy">
        <h1 class="hero-wordmark">{{ settings.heroTitle || settings.siteName }}</h1>
      </div>
    </HeroBanner>

    <!-- Top nav — fixed above both the hero and the sheet, so it stays
         visible through the whole scroll instead of getting covered along
         with the rest of the hero. -->
    <div class="topbar">
      <BrandMark />
      <div class="top-actions">
        <IconButton type="button" :aria-label="mode === 'dark' ? 'تغییر به حالت روشن' : 'تغییر به حالت تیره'" @click="toggleTheme">
          <Transition name="theme-swap" mode="out-in">
            <AppIcon :key="mode" :name="mode === 'dark' ? 'sun' : 'moon'" :size="17" :stroke-width="2" />
          </Transition>
        </IconButton>
        <IconButton as="NuxtLink" to="/user/favorites" :dot="wishDot" aria-label="علاقه‌مندی‌ها">
          <AppIcon name="heart" :size="17" :stroke-width="2" />
        </IconButton>
        <IconButton as="NuxtLink" to="/cart" aria-label="سبد خرید">
          <AppIcon name="bag" :size="17" :stroke-width="2" />
        </IconButton>
      </div>
    </div>

    <div class="sheet">
    <div class="scroll-progress" />

    <!-- Every block below is managed in the admin panel (Landing page): order, visibility,
         and which products / categories each product section shows. -->
    <template v-for="block in blocks" :key="block._id">
      <SearchBar v-if="block.type === 'search'" />

      <section v-else-if="block.type === 'categories'" class="section">
        <CategoryGrid :categories="categoryTiles" />
      </section>

      <!-- Special offer — set in the admin; hidden when there is none running -->
      <section v-else-if="block.type === 'offer'" class="section">
        <GlassBanner v-if="offer && !offerEnded" variant="flash" to="/special-offer">
          <div>
            <div class="flash-t1">⚡ {{ offer.title }}</div>
            <div class="flash-t2">{{ offerSubtitle(offer) }}</div>
          </div>
          <OfferCountdown :end="offer.endDate" @ended="offerEnded = true" />
        </GlassBanner>
      </section>

      <!-- Product section: newest / bestsellers / one category / one brand -->
      <section v-else-if="block.type === 'products'" class="section">
        <SectionHead :title="block.title" :to="block.link" />
        <div v-if="block.layout === 'grid'" class="grid2">
          <ProductCard
            v-for="p in block.products"
            :key="p._id || p.slug"
            :product="toCardProduct(p)"
            :thumb-height="150"
          />
        </div>
        <div v-else class="row-scroll">
          <ProductCard
            v-for="p in block.products"
            :key="p._id || p.slug"
            class="row-scroll__item"
            :product="toCardProduct(p)"
          />
        </div>
      </section>

      <!-- Admin-managed banners (hero first, then promo) -->
      <section v-else-if="block.type === 'banners' && banners.length" class="section banners">
        <GlassBanner
          v-for="b in banners"
          :key="b._id"
          variant="promo"
          :to="safeLink(b.ctaLink)"
          class="banner-item"
          :style="bannerStyle(b)"
        >
          <div class="promo-txt">
            <div v-if="b.eyebrow" class="promo-kicker">{{ b.eyebrow }}</div>
            <h3 class="promo-title">{{ b.title }}</h3>
            <p v-if="b.subtitle" class="promo-sub">{{ b.subtitle }}</p>
            <span v-if="b.cta" class="promo-cta">{{ b.cta }}</span>
          </div>
        </GlassBanner>
      </section>

      <!-- Brands -->
      <section v-else-if="block.type === 'brands' && brands.length" class="section">
        <SectionHead :title="block.title || 'برندهای ما'" />
        <div class="row-scroll">
          <NuxtLink
            v-for="b in brands"
            :key="b._id || b.slug"
            :to="`/products?brand=${b.slug}`"
            class="brand-chip"
          >
            <img v-if="b.logo" :src="b.logo" :alt="b.name" class="brand-chip__logo">
            <span v-else class="brand-chip__initial">{{ b.name?.[0] }}</span>
            <span class="brand-chip__name">{{ b.name }}</span>
          </NuxtLink>
        </div>
      </section>

      <!-- Latest blog posts — shown once at least one post is published -->
      <section v-else-if="block.type === 'blog' && posts.length" class="section">
        <SectionHead :title="block.title || 'آخرین مطالب وبلاگ'" to="/blog" />
        <div class="row-scroll">
          <NuxtLink v-for="post in posts" :key="post._id" :to="`/blog/${post.slug}`" class="blog-card">
            <div class="blog-card__thumb">
              <img v-if="post.featuredImage" :src="post.featuredImage" :alt="post.title" loading="lazy">
              <div v-else class="blog-card__fallback" />
            </div>
            <div class="blog-card__body">
              <h3 class="blog-card__title">{{ post.title }}</h3>
              <p v-if="post.excerpt" class="blog-card__excerpt">{{ post.excerpt }}</p>
              <span class="blog-card__date">{{ formatPostDate(post.publishedAt || post.createdAt) }}</span>
            </div>
          </NuxtLink>
        </div>
      </section>

      <!-- Trust strip -->
      <section v-else-if="block.type === 'trust'" class="section section--tight">
        <TrustStrip :items="trustItems" />
      </section>
    </template>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import AppIcon from '~/components/icons/AppIcon.vue'
import BrandMark from '~/components/ui/BrandMark.vue'
import IconButton from '~/components/ui/IconButton.vue'
import HeroBanner from '~/components/ui/HeroBanner.vue'
import SearchBar from '~/components/ui/SearchBar.vue'
import CategoryGrid from '~/components/ui/CategoryGrid.vue'
import GlassBanner from '~/components/ui/GlassBanner.vue'
import SectionHead from '~/components/ui/SectionHead.vue'
import ProductCard from '~/components/ui/ProductCard.vue'
import { toCardProduct } from '~/utils/productCard'
import { activeAnnouncement } from '~/utils/announcement'
import TrustStrip from '~/components/ui/TrustStrip.vue'
import OfferCountdown from '~/components/ui/OfferCountdown.vue'
import { offerSubtitle } from '~/utils/offer'
import { useWishlistStore } from '~/stores/wishlist.store'

useSeoMeta({ title: 'فروشگاه پوشاک' })

// The theme toggle exists only here, in the hero's own icon row.
const { mode, toggle: toggleTheme } = useTheme()

// The dot on the hero heart means "you have saved favorites". Favorites live in the
// browser, so it is decided after mount to keep server and client markup identical.
const wishlist = useWishlistStore()
const wishDot = ref(false)
onMounted(() => {
  watch(() => wishlist.count, (n) => { wishDot.value = n > 0 }, { immediate: true })
})

// ── Hero background — admin-configurable per theme, falls back to the
// bundled defaults when unset ──
const { settings } = useSiteSettings()

// The announcement bar (if the admin turned it on) sits at the very top of the page. The hero and
// the icon row are position:fixed, so they start below it and follow it up as the page scrolls
// (--ann-offset), instead of being drawn over its text. Its real height is measured after mount;
// until then a single line is assumed.
const annActive = computed(() => !!activeAnnouncement(settings.value))
let annHeight = 39
function measureAnnouncement() {
  annHeight = document.querySelector('.ann')?.offsetHeight || 39
  applyScroll()
}
const heroImageDark = computed(() => settings.value.heroImageDark || '/images/hero-photo.jpg')
const heroImageLight = computed(() => settings.value.heroImageLight || '/images/hero-photo-light.jpg')

// ── Landing-page layout — which blocks, in what order (Admin → صفحه اصلی) ──
// If the request fails the page still shows the classic layout instead of coming up empty.
const FALLBACK_BLOCKS = ['search', 'categories', 'offer', 'banners', 'brands', 'blog', 'trust']
  .map((type) => ({ _id: `fallback-${type}`, type, title: '' }))
const { data: blocksRes } = await useAsyncData(
  'home-blocks',
  () => $fetch('/api/v1/home-sections').catch(() => null),
  { transform: (r) => r?.data ?? r },
)
const blocks = computed(() => (Array.isArray(blocksRes.value) ? blocksRes.value : FALLBACK_BLOCKS))
// Only fetch the content of blocks that are actually on the page.
const has = (type) => blocks.value.some((b) => b.type === type)

// ── Category grid — real data with fixed, spec-literal presentation ──
// (labels/icons/order are the store's structural nav categories, same as
// the mockup; only the destination link is resolved from live category
// slugs when the backend has matching seeded categories).
const STATIC_TILES = [
  { key: 'women', icon: 'women', label: 'زنانه', sub: 'مد و پوشاک زنانه', gender: 'women' },
  { key: 'men', icon: 'men', label: 'مردانه', sub: 'استایل مردانه', gender: 'men' },
  { key: 'kids', icon: 'kids', label: 'بچگانه', sub: 'راحت و شاد برای کودکان', gender: 'kids' },
]

const { data: rootCategories } = await useAsyncData(
  'home-categories',
  () => (has('categories') ? $fetch('/api/v1/categories/roots').catch(() => []) : []),
  { transform: (r) => r?.data ?? r ?? [] },
)

const categoryTiles = computed(() => {
  const roots = rootCategories.value ?? []
  return STATIC_TILES.map((tile) => {
    const match = roots.find((c) => c.gender === tile.gender)
    return { ...tile, to: match ? `/category/${match.slug}` : '/products' }
  })
})

// ── Brands — admin-managed catalog brands, shown once at least one exists ──
const { data: brandsRes } = await useAsyncData(
  'home-brands',
  () => (has('brands') ? $fetch('/api/v1/brands').catch(() => []) : []),
  { transform: (r) => r?.data ?? r ?? [] },
)
const brands = computed(() => brandsRes.value ?? [])

// ── Latest blog posts (below the brands) ──
const { data: postsRes } = await useAsyncData(
  'home-blog',
  () => (has('blog') ? $fetch('/api/v1/blog', { params: { limit: 4 } }).catch(() => null) : null),
  { transform: (r) => r?.data ?? r },
)
const posts = computed(() => postsRes.value?.posts ?? [])
const postDate = new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' })
const formatPostDate = (v) => (v ? postDate.format(new Date(v)) : '')

// ── Banners — managed in the admin panel (hero + promo) ──
const { data: bannersRes } = await useAsyncData('home-banners', async () => {
  if (!has('banners')) return []
  const [hero, promo] = await Promise.all([
    $fetch('/api/v1/banners').catch(() => []),
    $fetch('/api/v1/banners/promo').catch(() => []),
  ])
  const list = (r) => (Array.isArray(r?.data) ? r.data : Array.isArray(r) ? r : [])
  return [...list(hero), ...list(promo)]
})
const banners = computed(() => bannersRes.value ?? [])
// Admin-entered links: a site path or https URL only; anything else (javascript:, data:, //host) falls back.
const safeLink = (l) => (typeof l === 'string' && /^(\/(?!\/)\S*|https:\/\/\S+)$/.test(l) ? l : '/products')
// Only allow safe CSS values from the admin-entered colours / image URL.
const cssColor = (c) => (/^#[0-9a-f]{3,8}$/i.test(c || '') ? c : null)
function bannerStyle(b) {
  const from = cssColor(b.bgFrom)
  const to = cssColor(b.bgTo)
  const style = {}
  const layers = []
  if (b.imageUrl && /^(\/|https?:\/\/)/.test(b.imageUrl) && !/["')\s]/.test(b.imageUrl))
    layers.push(`linear-gradient(90deg, rgba(0,0,0,.55), rgba(0,0,0,.1)), url(${b.imageUrl}) center/cover`)
  if (from && to) layers.push(`linear-gradient(135deg, ${from}, ${to})`)
  if (layers.length) style.background = layers.join(', ')
  return style
}

// ── Special offer (admin: «فروش ویژه») ──
const { data: offer } = await useAsyncData(
  'home-special-offer',
  () => (has('offer') ? $fetch('/api/v1/products/flash-sale').catch(() => null) : null),
  { transform: (r) => r?.data ?? null },
)
const offerEnded = ref(false)

// ── Scroll-linked sheet radius + progress bar ──
// The sheet starts flush (0 radius, per the "only the hero is rounded"
// design) and smoothly gains rounded top corners as it scrolls up over the
// hero, settling once fully covering it — then a thin bar on its top edge
// tracks the rest of the page's scroll progress.
const HERO_HEIGHT = 420
const rootEl = ref(null)
let scrollTicking = false

// Scrolling must not make Vue re-render this (large) page, so nothing reactive is touched here:
// the scroll position is written straight onto the page element as CSS variables, and the
// stylesheet turns them into the sheet's corner radius, the logo fill, the progress bar and the
// hero's offset below the announcement bar — transforms only, no layout work per frame.
function applyScroll() {
  const el = rootEl.value
  if (!el) return
  const y = window.scrollY
  const hero = Math.min(1, y / HERO_HEIGHT)
  const max = document.documentElement.scrollHeight - window.innerHeight
  el.style.setProperty('--hero-p', hero.toFixed(3))
  el.style.setProperty('--scroll-p', (max > 0 ? Math.min(1, Math.max(0, y / max)) : 0).toFixed(4))
  el.style.setProperty('--ann-offset', (annActive.value ? Math.max(0, annHeight - y) : 0).toFixed(1) + 'px')
}

function onScroll() {
  if (scrollTicking) return
  scrollTicking = true
  requestAnimationFrame(() => {
    applyScroll()
    scrollTicking = false
  })
}

onMounted(() => {
  measureAnnouncement()
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', measureAnnouncement)
})
onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', measureAnnouncement)
})
watch(annActive, () => nextTick(measureAnnouncement))

const trustItems = [
  { icon: 'shield', label: 'ضمانت اصالت' },
  { icon: 'card', label: 'پرداخت امن با ادمین' },
]
</script>

<style scoped>
/* Fixed hero + sliding sheet — the hero is pinned to the viewport (not
   sticky: a sticky element's "stuck" range is bounded by its own parent's
   height, and since hero's parent here is the whole page, sticky made it
   stay pinned for the entire scroll instead of just the reveal zone).
   .hero-spacer reserves the hero's height in normal document flow; .sheet
   then starts in ordinary flow right at the spacer's end (no negative
   margin) and, being normal-flow content, slides upward with scroll while
   the fixed hero stays put — naturally covering it as the user scrolls,
   with no JS needed for the cover itself. */
.hero-spacer {
  /* Sits directly behind the fixed hero at the exact same position, so the
     tiny triangular gaps its rounded bottom corners cut away show this
     same glass tone instead of the raw page background — otherwise those
     slivers read as a mismatched color against the sheet's glass tint,
     which is what the rest of the page actually looks like. */
  height: 420px;
  background: var(--glass-strong);
}
.home-hero {
  position: fixed;
  top: 0;
  transform: translate3d(0, var(--ann-offset, 0px), 0);
  inset-inline: 0;
  z-index: 0;
  height: 420px;
  max-width: 480px;
  margin-inline: auto;
  border-radius: 0 0 40px 40px;
}
.sheet {
  position: relative;
  z-index: 1;
  overflow: hidden;
  /* Solid tint instead of a blurred see-through: a big backdrop blur over the hero photo has to be
     recomputed every frame while the sheet slides, which is what made scrolling stutter. */
  background: linear-gradient(var(--glass-strong), var(--glass-strong)), rgb(var(--bg-rgb));
  border-radius: calc(var(--hero-p, 0) * 28px) calc(var(--hero-p, 0) * 28px) 0 0;
  padding-top: 18px;
  /* The one space between every block on the home page. */
  --section-gap: 32px;
  padding-bottom: var(--section-gap);
}
.sheet :deep(.search-bar) { margin-bottom: var(--section-gap); }

.scroll-progress {
  position: absolute;
  top: 0;
  inset-inline: 0;
  height: 3px;
  z-index: 2;
  background: linear-gradient(90deg, #6EB082, #E7C878);
  transform: scaleX(var(--scroll-p, 0));
  transform-origin: 0 50%;
  will-change: transform;
}
[dir='rtl'] .scroll-progress { transform-origin: 100% 50%; }

.topbar {
  position: fixed;
  top: max(14px, env(safe-area-inset-top));
  transform: translate3d(0, var(--ann-offset, 0px), 0);
  inset-inline: 18px;
  z-index: 2;
  max-width: 444px;
  margin-inline: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.top-actions { display: flex; gap: 8px; }

.hero-copy {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: flex-end;
  min-height: 240px;
  padding: 150px 20px 26px;
  text-align: left;
  color: #fff;
}

.hero-wordmark {
  font-size: 28px;
  font-weight: 800;
  letter-spacing: .5px;
  color: #fff;
  text-shadow: 0 2px 16px rgba(0, 0, 0, .5);
}

.section { display: flow-root; margin: 0 0 var(--section-gap); }
/* The last block: the sheet's own bottom padding provides the space below it. */
/* The trust icons sit in 40px boxes with ~10px of air above them; pull that back so the visible
   gap matches the others. */
.section--tight { margin: -10px 0 0; }

.flash-t1 { font-size: 14px; font-weight: 700; margin-bottom: 3px; color: #fff; }
[data-theme='light'] .flash-t1 { color: var(--text-primary); }
.flash-t2 { font-size: 12px; color: rgba(245, 247, 243, .75); }
[data-theme='light'] .flash-t2 { color: var(--text-secondary); }


/* A sideways-scrolling row clips whatever leaves its box, which cut the card shadows into a hard
   line under the row. The padding gives the shadows room; the equal negative margin takes that room
   back out of the layout, so spacing is unaffected. */
.row-scroll {
  display: flex;
  gap: 12px;
  overflow-x: auto;
  padding: 16px 18px 44px;
  margin: -16px 0 -44px;
  scroll-snap-type: x proximity;
  scrollbar-width: none;
}
.row-scroll::-webkit-scrollbar { display: none; }
.row-scroll__item { flex: 0 0 132px; scroll-snap-align: start; }

.blog-card {
  flex: 0 0 220px;
  scroll-snap-align: start;
  display: flex;
  flex-direction: column;
  border-radius: 18px;
  overflow: hidden;
  text-decoration: none;
  color: inherit;
  border: 1px solid var(--glass-border);
  background: var(--glass);
  box-shadow: 0 10px 24px rgba(0, 0, 0, .3);
}
[data-theme='light'] .blog-card { box-shadow: var(--glass-shadow); }
.blog-card__thumb { height: 120px; background: var(--glass-strong); }
.blog-card__thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.blog-card__fallback { width: 100%; height: 100%; background: radial-gradient(120% 120% at 30% 20%, #A9C9B4 0%, #3D8B52 55%, #0F1A13 100%); }
.blog-card__body { display: flex; flex-direction: column; gap: 6px; padding: 10px 12px 12px; }
.blog-card__title {
  font-size: 13px; font-weight: 700; line-height: 1.5; color: var(--text-primary);
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.blog-card__excerpt {
  font-size: 11.5px; line-height: 1.7; color: var(--text-secondary);
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.blog-card__date { font-size: 11px; color: var(--text-disabled); }
.p-skel { flex: 0 0 132px; height: 200px; border-radius: 18px; background: var(--glass); animation: pulse 1.6s ease-in-out infinite; }
.p-skel--grid { flex: unset; height: 230px; }

.empty-hint { margin: 0 18px; font-size: 12.5px; color: var(--text-secondary); }

.promo-txt { position: relative; }
.promo-kicker { font-size: 12px; font-weight: 700; letter-spacing: .5px; margin-bottom: 6px; color: var(--brand-light); }
[data-theme='light'] .promo-kicker { color: var(--brand-dark); }
.promo-title { font-size: 17px; font-weight: 800; margin-bottom: 10px; color: #fff; }
[data-theme='light'] .promo-title { color: var(--text-primary); }
.promo-cta {
  font-size: 12px;
  font-weight: 700;
  padding: 9px 16px;
  border-radius: 999px;
  display: inline-block;
  color: #16241C;
  background: #F5F7F3;
}
[data-theme='light'] .promo-cta { color: #fff; background: var(--brand-dark); }
.banners { display: flex; flex-direction: column; gap: 12px; }
.promo-sub { font-size: 12.5px; margin: -4px 0 10px; color: rgba(255, 255, 255, .8); }
[data-theme='light'] .promo-sub { color: var(--text-secondary); }
.promo-num { font-size: 34px; font-weight: 800; color: rgba(255, 255, 255, .18); position: relative; }
[data-theme='light'] .promo-num { color: rgba(30, 40, 34, .10); }

.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 0 18px; }

.brand-chip {
  flex: 0 0 auto;
  scroll-snap-align: start;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 78px;
  text-align: center;
}
.brand-chip__logo,
.brand-chip__initial {
  width: 58px;
  height: 58px;
  border-radius: 50%;
  background: var(--glass);
  border: 1px solid var(--glass-border);
}
.brand-chip__logo { object-fit: cover; }
.brand-chip__initial {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: 800;
  color: var(--text-primary);
}
.brand-chip__name {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.theme-swap-enter-active,
.theme-swap-leave-active {
  transition: opacity .2s ease, transform .2s ease;
}
.theme-swap-enter-from {
  opacity: 0;
  transform: rotate(-45deg) scale(.6);
}
.theme-swap-leave-to {
  opacity: 0;
  transform: rotate(45deg) scale(.6);
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: .6; }
}
</style>
