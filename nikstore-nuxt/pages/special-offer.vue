<template>
  <div class="offer-page">
    <NuxtLink to="/" class="offer-page__back">
      <AppIcon name="chevron-right" :size="15" :stroke-width="2.2" />
      بازگشت به خانه
    </NuxtLink>

    <template v-if="offer">
      <header class="offer-page__head">
        <div>
          <h1>⚡ {{ offer.title }}</h1>
          <p>{{ offerSubtitle(offer) }}</p>
        </div>
        <OfferCountdown :end="offer.endDate" @ended="refresh" />
      </header>
      <div class="offer-page__grid">
        <ProductCard v-for="p in offer.products" :key="p._id" :product="toCardProduct(p)" :thumb-height="150" />
      </div>
    </template>

    <p v-else class="offer-page__empty">
      در حال حاضر فروش ویژه‌ای فعال نیست.
      <NuxtLink to="/products">دیدن همه محصولات</NuxtLink>
    </p>
  </div>
</template>

<script setup>
import AppIcon from '~/components/icons/AppIcon.vue'
import ProductCard from '~/components/ui/ProductCard.vue'
import OfferCountdown from '~/components/ui/OfferCountdown.vue'
import { toCardProduct } from '~/utils/productCard'
import { offerSubtitle } from '~/utils/offer'

const { data: offer, refresh } = await useAsyncData(
  'special-offer',
  () => $fetch('/api/v1/products/flash-sale').catch(() => null),
  { transform: (r) => r?.data ?? null },
)

useSeoMeta({ title: () => offer.value?.title || 'فروش ویژه' })
</script>

<style scoped>
.offer-page { padding: 16px 18px 8px; }
.offer-page__back { display: inline-flex; align-items: center; gap: 4px; font-size: 12.5px; color: var(--text-secondary); margin-bottom: 14px; }
.offer-page__head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin-bottom: 16px; }
.offer-page__head h1 { font-size: 18px; font-weight: 800; color: var(--text-primary); }
.offer-page__head p { margin-top: 4px; font-size: 12.5px; color: var(--text-secondary); line-height: 1.7; }
.offer-page__grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.offer-page__empty { margin-top: 40px; text-align: center; font-size: 13px; line-height: 2.2; color: var(--text-secondary); }
.offer-page__empty a { display: block; color: var(--brand-light); font-weight: 700; }
</style>
