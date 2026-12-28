<template>
  <section class="visits">
    <div class="visits__head">
      <h2 class="visits__title">بازدید سایت</h2>
      <div class="visits__range" role="group" aria-label="بازه نمودار">
        <button
          v-for="r in ranges"
          :key="r.days"
          type="button"
          class="visits__range-btn"
          :class="{ 'visits__range-btn--active': days === r.days }"
          @click="setDays(r.days)"
        >
          {{ r.label }}
        </button>
      </div>
    </div>

    <p v-if="error" class="visits__error">دریافت آمار بازدید با خطا مواجه شد. {{ error }}</p>

    <div class="visits__stats">
      <AdminCard class="stat-card">
        <p class="stat-card__label">بازدیدکنندگان امروز</p>
        <p class="stat-card__value">
          <span v-if="loading">—</span>
          <template v-else>
            {{ fmt(data?.today?.visitors) }}
            <span v-if="change" class="visits__change" :class="{ 'visits__change--down': change.startsWith('−') }">{{ change }}</span>
          </template>
        </p>
        <p v-if="!loading" class="stat-card__hint">دیروز: {{ fmt(data?.yesterday?.visitors) }}</p>
      </AdminCard>
      <AdminCard class="stat-card">
        <p class="stat-card__label">بازدید صفحات امروز</p>
        <p class="stat-card__value">{{ loading ? '—' : fmt(data?.today?.views) }}</p>
        <p v-if="!loading" class="stat-card__hint">دیروز: {{ fmt(data?.yesterday?.views) }}</p>
      </AdminCard>
      <AdminCard class="stat-card">
        <p class="stat-card__label">کل بازدیدکنندگان</p>
        <p class="stat-card__value">{{ loading ? '—' : fmt(data?.total?.visitors) }}</p>
        <p class="stat-card__hint">هر نفر یک‌بار شمرده می‌شود</p>
      </AdminCard>
      <AdminCard class="stat-card">
        <p class="stat-card__label">کل بازدید صفحات</p>
        <p class="stat-card__value">{{ loading ? '—' : fmt(data?.total?.views) }}</p>
        <p class="stat-card__hint">از ابتدای ثبت آمار</p>
      </AdminCard>
    </div>

    <AdminCard :title="`بازدیدکنندگان روزانه — ${days.toLocaleString('fa-IR')} روز گذشته`">
      <p v-if="!loading && !hasData" class="visits__empty">هنوز بازدیدی ثبت نشده است. آمار از اولین بازدید کاربران نمایش داده می‌شود.</p>
      <div v-else class="visits__chart" role="img" :aria-label="`نمودار بازدیدکنندگان ${days} روز گذشته`">
        <div
          v-for="bar in bars"
          :key="bar.day"
          class="visits__col"
          :title="`${dayLabel(bar.day, { weekday: 'long', month: 'long', day: 'numeric' })}\nبازدیدکننده: ${fmt(bar.visitors)}\nبازدید صفحه: ${fmt(bar.views)}`"
        >
          <div class="visits__bar" :style="{ height: bar.height + '%' }" />
        </div>
      </div>
      <div v-if="bars.length" class="visits__axis">
        <span>{{ dayLabel(bars[0].day) }}</span>
        <span>{{ dayLabel(bars[bars.length - 1].day) }}</span>
      </div>
    </AdminCard>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import AdminCard from '../../../components/common/AdminCard.vue'
import { adminService } from '../../../services/admin.service'
import { chartBars, changeVsYesterday, dayLabel } from '../../../utils/visits'

const ranges = [
  { days: 7, label: '۷ روز' },
  { days: 30, label: '۳۰ روز' },
  { days: 90, label: '۹۰ روز' },
]

const days = ref(30)
const data = ref(null)
const loading = ref(true)
const error = ref('')

const bars = computed(() => chartBars(data.value?.daily))
const hasData = computed(() => (data.value?.total?.views ?? 0) > 0)
const change = computed(() => changeVsYesterday(data.value?.today?.visitors, data.value?.yesterday?.visitors))

const fmt = (n) => (n === undefined || n === null ? '—' : Number(n).toLocaleString('fa-IR'))

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await adminService.getVisitStats({ days: days.value })
    data.value = res.data
  } catch (e) {
    error.value = e.response?.data?.message || 'خطای غیرمنتظره'
  } finally {
    loading.value = false
  }
}

function setDays(n) {
  if (n === days.value) return
  days.value = n
  load()
}

onMounted(load)
</script>

<style scoped>
.visits { display: flex; flex-direction: column; gap: 16px; }
.visits__head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.visits__title { font-size: 16px; font-weight: 700; color: var(--text-primary); }

.visits__range { display: inline-flex; gap: 4px; padding: 3px; border-radius: 999px; background: var(--glass); border: 1px solid var(--glass-border); }
.visits__range-btn { padding: 5px 14px; border-radius: 999px; font-size: 12.5px; font-weight: 600; color: var(--text-secondary); background: transparent; border: 0; cursor: pointer; }
.visits__range-btn--active { color: #fff; background: linear-gradient(135deg, #38814D 0%, #2D6B3E 100%); }

.visits__error { font-size: 13px; color: var(--danger-text); }
.visits__stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
@media (max-width: 1023px) { .visits__stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }

.stat-card { padding: 4px; }
.stat-card :deep(.admin-card__body) { padding: 18px 20px; }
.stat-card__label { font-size: 12px; color: var(--text-secondary); margin-bottom: 8px; }
.stat-card__value { font-size: 20px; font-weight: 700; color: var(--text-primary); }
.stat-card__hint { font-size: 11.5px; color: var(--text-secondary); margin-top: 6px; }

.visits__change { font-size: 12px; font-weight: 700; margin-inline-start: 8px; color: #2E9E5B; }
.visits__change--down { color: var(--danger-text); }

.visits__empty { font-size: 13px; color: var(--text-secondary); padding: 8px 0; }
.visits__chart { display: flex; align-items: flex-end; gap: 3px; height: 160px; }
.visits__col { flex: 1 1 0; min-width: 0; height: 100%; display: flex; align-items: flex-end; border-radius: 4px; }
.visits__col:hover { background: var(--glass); }
.visits__bar { width: 100%; min-height: 0; border-radius: 4px 4px 0 0; background: linear-gradient(180deg, #6EB082 0%, #2D6B3E 100%); transition: height .25s ease; }
.visits__axis { display: flex; justify-content: space-between; margin-top: 8px; font-size: 11.5px; color: var(--text-secondary); }
</style>
