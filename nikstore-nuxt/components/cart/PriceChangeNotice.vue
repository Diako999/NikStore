<template>
  <div v-if="cart.priceChanges.length || cart.stockChanges.length" class="pcn" role="status">
    <div class="pcn__body">
      <template v-if="cart.priceChanges.length">
        <p class="pcn__title">قیمت برخی کالاها تغییر کرده است</p>
        <ul class="pcn__list">
          <li v-for="c in cart.priceChanges" :key="c.name + c.from">
            {{ c.name }}: <s>{{ formatPrice(c.from) }}</s> ← <strong>{{ formatPrice(c.to) }}</strong>
          </li>
        </ul>
        <p class="pcn__hint">سبد خرید با آخرین قیمت‌ها به‌روز شد.</p>
      </template>
      <template v-if="cart.stockChanges.length">
        <p class="pcn__title">موجودی برخی کالاها کمتر از تعداد سبد شما است</p>
        <ul class="pcn__list">
          <li v-for="c in cart.stockChanges" :key="c.name + c.from">
            {{ c.name }}:
            <template v-if="c.to === 0">دیگر موجود نیست و از سبد حذف شد</template>
            <template v-else>فقط {{ toPersianDigits(c.to) }} عدد موجود است (تعداد از {{ toPersianDigits(c.from) }} به {{ toPersianDigits(c.to) }} کاهش یافت)</template>
          </li>
        </ul>
      </template>
    </div>
    <button type="button" class="pcn__x" aria-label="بستن" @click="cart.dismissPriceChanges()">×</button>
  </div>
</template>

<script setup>
import { useCartStore } from '~/stores/cart.store'
import { formatPrice, toPersianDigits } from '~/utils/format'

// Shown on the cart and checkout pages after the cart was re-priced against the live catalog.
const cart = useCartStore()
</script>

<style scoped>
.pcn { display: flex; align-items: flex-start; gap: 10px; margin: 0 18px 14px; padding: 12px 14px; border-radius: 16px; color: var(--text-primary); background: var(--glass); border: 1px solid var(--glass-border); border-inline-start: 4px solid #e0a43a; }
.pcn__body { flex: 1; font-size: 12.5px; line-height: 1.9; }
.pcn__title { margin: 0 0 4px; font-weight: 800; font-size: 13px; }
.pcn__list { margin: 0; padding: 0; list-style: none; color: var(--text-secondary); }
.pcn__hint { margin: 4px 0 0; color: var(--text-secondary); }
.pcn__x { width: 28px; height: 28px; flex: none; border-radius: 50%; font-size: 18px; line-height: 1; color: var(--text-secondary); background: none; border: 0; cursor: pointer; }
</style>
