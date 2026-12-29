<template>
  <div class="report">
    <div class="report__head no-print">
      <div>
        <h1 class="report__title">گزارش فروش</h1>
        <p class="report__hint">
          فهرست سفارش‌ها با اطلاعات مشتری، مبلغ پرداختی و رسید بارگذاری‌شده. فیلتر کنید، سپس گزارش را ذخیره (CSV برای اکسل) یا چاپ کنید.
        </p>
      </div>
      <div class="report__actions">
        <AdminButton variant="secondary" size="sm" icon="file-text" :disabled="!rows.length" @click="exportCsv">ذخیره گزارش (CSV)</AdminButton>
        <AdminButton variant="secondary" size="sm" icon="receipt" :disabled="!rows.length" @click="printReport">چاپ / ذخیره PDF</AdminButton>
      </div>
    </div>

    <AdminCard class="no-print">
      <div class="report__filters">
        <AdminInput v-model="startDate" type="date" label="از تاریخ" />
        <AdminInput v-model="endDate" type="date" label="تا تاریخ" />
        <AdminSelect v-model="paymentStatus" label="پرداخت" :options="paymentOptions" />
        <AdminSelect v-model="status" label="وضعیت سفارش" :options="statusOptions" />
        <AdminInput v-model="search" label="جستجو" placeholder="شماره سفارش یا موبایل" icon="search" @keyup.enter="load" />
        <AdminButton size="sm" icon="refresh" :loading="loading" @click="load">نمایش گزارش</AdminButton>
      </div>
    </AdminCard>

    <div class="report__print-title print-only">
      گزارش فروش — {{ rangeLabel }}
    </div>

    <div class="report__summary">
      <div class="report__stat"><span>تعداد سفارش‌ها</span><strong>{{ formatNumber(summary.count) }}</strong></div>
      <div class="report__stat report__stat--ok"><span>پرداخت‌شده</span><strong>{{ formatPrice(summary.paidTotal) }}</strong><small>{{ formatNumber(summary.paidCount) }} سفارش</small></div>
      <div class="report__stat"><span>در انتظار پرداخت</span><strong>{{ formatPrice(summary.unpaidTotal) }}</strong><small>{{ formatNumber(summary.unpaidCount) }} سفارش</small></div>
      <div class="report__stat"><span>دارای رسید</span><strong>{{ formatNumber(summary.withReceipt) }}</strong><small>لغو شده: {{ formatNumber(summary.cancelledCount) }}</small></div>
    </div>

    <p v-if="truncated" class="report__warn no-print">فقط جدیدترین {{ formatNumber(rows.length) }} سفارش نمایش داده شده است؛ جمع‌ها شامل همه سفارش‌های این فیلتر است. بازه را کوچک‌تر کنید.</p>

    <AdminCard flush>
      <AdminTable :columns="columns" :rows="rows" :loading="loading">
        <template #cell-orderNumber="{ row }">
          <RouterLink class="report__link" :to="`/orders/${row._id}`">{{ row.orderNumber }}</RouterLink>
          <div class="report__sub">{{ formatDateTime(row.createdAt) }}</div>
        </template>
        <template #cell-customer="{ row }">
          <div>{{ recipient(row).name }}</div>
          <div class="report__sub"><bdi>{{ recipient(row).phone }}</bdi></div>
        </template>
        <template #cell-address="{ row }">
          <span class="report__sub report__sub--text">{{ addressLine(row) }}</span>
        </template>
        <template #cell-total="{ row }">
          <strong>{{ formatPrice(row.total) }}</strong>
          <div class="report__sub">{{ row.paymentStatus === 'paid' ? 'پرداخت شده' : 'پرداخت نشده' }}<template v-if="row.paidAt"> — {{ formatDate(row.paidAt) }}</template></div>
        </template>
        <template #cell-status="{ value }">
          <AdminBadge :variant="ORDER_STATUS_BADGE[value] || 'neutral'">{{ ORDER_STATUS_LABELS[value] || value }}</AdminBadge>
        </template>
        <template #cell-paymentReceipt="{ row }">
          <a v-if="row.paymentReceipt" :href="row.paymentReceipt" target="_blank" rel="noopener">
            <img :src="row.paymentReceipt" alt="رسید" class="report__receipt">
          </a>
          <span v-else class="report__sub">—</span>
        </template>
        <template #empty>سفارشی با این فیلتر یافت نشد</template>
      </AdminTable>
    </AdminCard>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import AdminCard from '../../components/common/AdminCard.vue'
import AdminTable from '../../components/common/AdminTable.vue'
import AdminBadge from '../../components/common/AdminBadge.vue'
import AdminInput from '../../components/common/AdminInput.vue'
import AdminSelect from '../../components/common/AdminSelect.vue'
import AdminButton from '../../components/common/AdminButton.vue'
import { orderService } from '../../services/order.service'
import { formatNumber, formatPrice, formatDate, formatDateTime } from '../../utils/format'
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_BADGE,
  PAYMENT_STATUSES,
  PAYMENT_STATUS_LABELS,
} from '../../constants/orderStatus'

const columns = [
  { key: 'orderNumber', label: 'سفارش' },
  { key: 'customer', label: 'مشتری' },
  { key: 'address', label: 'آدرس' },
  { key: 'total', label: 'مبلغ', align: 'end' },
  { key: 'status', label: 'وضعیت' },
  { key: 'paymentReceipt', label: 'رسید', width: '90px' },
]

// Default view is what the admin is after: orders that have been paid.
const paymentOptions = [
  { value: '', label: 'همه' },
  ...PAYMENT_STATUSES.map((value) => ({ value, label: PAYMENT_STATUS_LABELS[value] })),
]
const statusOptions = [
  { value: '', label: 'همه وضعیت‌ها' },
  ...ORDER_STATUSES.map((value) => ({ value, label: ORDER_STATUS_LABELS[value] })),
]

const startDate = ref('')
const endDate = ref('')
const paymentStatus = ref('paid')
const status = ref('')
const search = ref('')
const loading = ref(false)
const rows = ref([])
const truncated = ref(false)
const emptySummary = { count: 0, cancelledCount: 0, paidCount: 0, paidTotal: 0, unpaidCount: 0, unpaidTotal: 0, withReceipt: 0 }
const summary = ref({ ...emptySummary })

const rangeLabel = computed(() => {
  const from = startDate.value ? formatDate(startDate.value) : 'ابتدا'
  const to = endDate.value ? formatDate(endDate.value) : 'امروز'
  return `از ${from} تا ${to}`
})

function recipient(row) {
  // Prefer who the order is shipped to; fall back to the account holder.
  const a = row.shippingAddress
  const u = row.userId && typeof row.userId === 'object' ? row.userId : null
  return {
    name: a?.recipientName || [u?.firstName, u?.lastName].filter(Boolean).join(' ') || '—',
    phone: a?.recipientPhone || u?.phone || '—',
  }
}

function addressLine(row) {
  const a = row.shippingAddress
  if (!a) return '—'
  return [a.province, a.city, a.street, a.detail].filter(Boolean).join('، ') + (a.postalCode ? ` — کد پستی ${a.postalCode}` : '')
}

async function load() {
  loading.value = true
  try {
    const params = {}
    if (startDate.value) params.startDate = startDate.value
    if (endDate.value) params.endDate = endDate.value
    if (paymentStatus.value) params.paymentStatus = paymentStatus.value
    if (status.value) params.status = status.value
    if (search.value.trim()) params.search = search.value.trim()
    const { data } = await orderService.adminReport(params)
    rows.value = data?.items ?? []
    summary.value = { ...emptySummary, ...(data?.summary ?? {}) }
    truncated.value = !!data?.truncated
  } catch {
    rows.value = []
    summary.value = { ...emptySummary }
    truncated.value = false
  } finally {
    loading.value = false
  }
}

// Excel-friendly CSV: UTF-8 with BOM so Persian text opens correctly; every cell quoted, and a
// leading = + - @ is neutralised so a customer-typed name cannot run as a spreadsheet formula.
function cell(v) {
  let s = String(v ?? '')
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

function exportCsv() {
  const header = ['شماره سفارش', 'تاریخ ثبت', 'نام مشتری', 'موبایل', 'استان', 'شهر', 'آدرس', 'کد پستی', 'مبلغ (تومان)', 'وضعیت پرداخت', 'تاریخ پرداخت', 'وضعیت سفارش', 'لینک رسید']
  const origin = window.location.origin
  const lines = rows.value.map((r) => {
    const who = recipient(r)
    const a = r.shippingAddress || {}
    return [
      r.orderNumber, formatDateTime(r.createdAt), who.name, who.phone, a.province, a.city,
      [a.street, a.detail].filter(Boolean).join('، '), a.postalCode, r.total,
      r.paymentStatus === 'paid' ? 'پرداخت شده' : 'پرداخت نشده',
      r.paidAt ? formatDateTime(r.paidAt) : '', ORDER_STATUS_LABELS[r.status] || r.status,
      r.paymentReceipt ? origin + r.paymentReceipt : '',
    ].map(cell).join(',')
  })
  const total = ['', '', '', '', '', '', '', 'جمع پرداخت‌شده', summary.value.paidTotal].map(cell).join(',')
  const csv = '﻿' + [header.map(cell).join(','), ...lines, total].join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `sales-report-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function printReport() {
  window.print()
}

onMounted(load)
</script>

<style scoped>
.report { display: flex; flex-direction: column; gap: 18px; }
.report__head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.report__title { font-size: 20px; font-weight: 700; color: var(--text-primary); }
.report__hint { font-size: 12.5px; color: var(--text-secondary); line-height: 1.8; margin-top: 4px; max-width: 560px; }
.report__actions { display: flex; gap: 8px; flex-wrap: wrap; }
.report__filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; align-items: end; }
.report__summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; }
.report__stat {
  display: flex; flex-direction: column; gap: 4px; padding: 14px 16px; border-radius: 16px;
  background: var(--glass); border: 1px solid var(--glass-border); color: var(--text-primary);
}
.report__stat span, .report__stat small { font-size: 12px; color: var(--text-secondary); }
.report__stat strong { font-size: 16px; }
.report__stat--ok strong { color: #2f9e5a; }
.report__warn { padding: 10px 14px; border-radius: 12px; background: rgba(231, 175, 66, .14); color: var(--text-primary); font-size: 12.5px; }
.report__link { font-weight: 700; color: var(--text-primary); }
.report__sub { font-size: 11.5px; color: var(--text-secondary); margin-top: 2px; }
.report__sub--text { line-height: 1.7; }
.report__receipt { width: 56px; height: 56px; object-fit: cover; border-radius: 8px; border: 1px solid var(--glass-border); background: var(--glass); display: block; }
.print-only { display: none; }

@media print {
  .no-print { display: none !important; }
  .print-only { display: block; font-size: 16px; font-weight: 700; margin-bottom: 8px; }
}
</style>
