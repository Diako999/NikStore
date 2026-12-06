<template>
  <div class="discounts">
    <div class="discounts__head">
      <h1 class="discounts__title">تخفیف‌ها</h1>
      <AdminButton icon="plus" @click="openCreate">تخفیف جدید</AdminButton>
    </div>

    <AdminCard flush>
      <AdminTable :columns="columns" :rows="discounts" :loading="loading">
        <template #cell-title="{ row }">
          <div class="discounts__title-cell">
            <span class="discounts__title-text">{{ row.title }}</span>
            <span v-if="row.code" class="discounts__code">{{ row.code }}</span>
          </div>
        </template>
        <template #cell-value="{ row }">
          {{ row.discountType === 'percentage' ? `${formatNumber(row.value)}٪` : formatPrice(row.value) }}
        </template>
        <template #cell-targetType="{ row }">{{ targetSummary(row, formatNumber) }}</template>
        <template #cell-dates="{ row }">
          <span class="discounts__dates">{{ dateRange(row) }}</span>
        </template>
        <template #cell-isActive="{ row }">
          <AdminButton variant="ghost" size="sm" @click="toggle(row)">
            <AdminBadge :variant="statusOf(row).variant">{{ statusOf(row).label }}</AdminBadge>
          </AdminButton>
        </template>
        <template #cell-actions="{ row }">
          <div class="discounts__row-actions">
            <AdminButton variant="ghost" size="sm" icon="edit" @click="openEdit(row)">ویرایش</AdminButton>
            <AdminButton variant="ghost" size="sm" icon="trash" @click="confirmDelete(row)">حذف</AdminButton>
          </div>
        </template>
        <template #empty>هنوز تخفیفی ثبت نشده است</template>
      </AdminTable>
      <AdminPagination v-model:page="page" :page-size="limit" :total="total" />
    </AdminCard>

    <AdminModal v-model="modalOpen" :title="editing ? 'ویرایش تخفیف' : 'تخفیف جدید'" width="600px">
      <form class="discounts__form" novalidate @submit.prevent="submit">
        <AdminInput v-model="form.title" label="عنوان تخفیف" placeholder="مثلاً: جشنواره زمستانه" />

        <div class="discounts__field">
          <span class="discounts__label">نوع و مقدار تخفیف</span>
          <div class="discounts__tabs" role="tablist" aria-label="نوع تخفیف">
            <button
              v-for="t in typeOptions"
              :key="t.value"
              type="button"
              role="tab"
              class="discounts__tab"
              :class="{ 'is-on': form.discountType === t.value }"
              :aria-selected="form.discountType === t.value"
              @click="form.discountType = t.value"
            >{{ t.label }}</button>
          </div>
          <AdminInput
            v-model.number="form.value"
            type="number"
            :label="form.discountType === 'percentage' ? 'درصد تخفیف (۱ تا ۱۰۰)' : 'مبلغ تخفیف (تومان)'"
          />
          <p v-if="preview" class="discounts__preview">
            مثال: کالای {{ formatPrice(preview.original) }}
            ← بعد از تخفیف <strong>{{ formatPrice(preview.final) }}</strong>
          </p>
        </div>

        <div class="discounts__row">
          <AdminInput v-model="form.startDate" type="date" label="تاریخ شروع" />
          <AdminInput v-model="form.endDate" type="date" label="تاریخ پایان" />
        </div>
        <p class="discounts__hint">هر کدام از تاریخ‌ها را می‌توانید خالی بگذارید. تخفیف تا پایان روزِ «تاریخ پایان» اعمال می‌شود.</p>

        <AdminTextarea v-model="form.description" label="توضیحات (اختیاری)" :rows="2" :maxlength="500" />

        <div class="discounts__field">
          <span class="discounts__label">اعمال روی</span>
          <label class="discounts__checkbox">
            <input v-model="form.appliesToAll" type="checkbox">
            همه محصولات فروشگاه
          </label>
          <TargetPicker
            v-if="!form.appliesToAll"
            v-model:product-ids="form.productIds"
            v-model:category-ids="form.categoryIds"
            section="targets"
          />
          <p v-if="!form.appliesToAll" class="discounts__hint">می‌توانید هم دسته‌بندی و هم محصول مشخص انتخاب کنید؛ تخفیف روی همه‌ی آن‌ها اعمال می‌شود.</p>
        </div>

        <details class="discounts__advanced" :open="advancedOpen">
          <summary>تنظیمات پیشرفته (کد تخفیف، سقف، حداقل سفارش، برند)</summary>
          <div class="discounts__advanced-body">
            <AdminInput v-model="form.code" label="کد تخفیف (خالی = تخفیف خودکار بدون نیاز به کد)" />
            <AdminInput
              v-if="form.discountType === 'percentage'"
              v-model.number="form.maxDiscountAmount"
              type="number"
              label="سقف مبلغ تخفیف (اختیاری)"
            />
            <AdminInput v-model.number="form.minOrderAmount" type="number" label="حداقل مبلغ سفارش (اختیاری)" />
            <TargetPicker v-if="!form.appliesToAll" v-model:brand-ids="form.brandIds" section="brands" />
          </div>
        </details>

        <label class="discounts__checkbox">
          <input v-model="form.isActive" type="checkbox">
          فعال
        </label>
        <div class="discounts__form-actions">
          <AdminButton type="submit" :loading="saving">{{ editing ? 'ذخیره' : 'ایجاد' }}</AdminButton>
          <AdminButton variant="secondary" type="button" @click="modalOpen = false">انصراف</AdminButton>
        </div>
      </form>
    </AdminModal>

    <AdminConfirm
      v-model="confirmOpen"
      title="حذف تخفیف"
      :message="`آیا از حذف «${toDelete?.title ?? ''}» مطمئن هستید؟`"
      danger
      :loading="deleting"
      @confirm="handleDelete"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import AdminCard from '../../components/common/AdminCard.vue'
import AdminTable from '../../components/common/AdminTable.vue'
import AdminButton from '../../components/common/AdminButton.vue'
import AdminBadge from '../../components/common/AdminBadge.vue'
import AdminPagination from '../../components/common/AdminPagination.vue'
import AdminModal from '../../components/common/AdminModal.vue'
import AdminInput from '../../components/common/AdminInput.vue'
import AdminSelect from '../../components/common/AdminSelect.vue'
import AdminTextarea from '../../components/common/AdminTextarea.vue'
import AdminConfirm from '../../components/common/AdminConfirm.vue'
import { discountService } from '../../services/discount.service'
import { formatDate, formatNumber, formatPrice } from '../../utils/format'
import { toast } from '../../composables/useToast'
import {
  buildDiscountPayload, discountPreview, emptyDiscountForm, formFromDiscount, targetSummary, validateDiscountForm,
} from '../../utils/discountForm'
import TargetPicker from './components/TargetPicker.vue'

const columns = [
  { key: 'title', label: 'عنوان' },
  { key: 'value', label: 'مقدار' },
  { key: 'targetType', label: 'اعمال روی' },
  { key: 'dates', label: 'زمان' },
  { key: 'isActive', label: 'وضعیت' },
  { key: 'actions', label: '', width: '180px', align: 'end' },
]

const typeOptions = [
  { label: 'درصدی', value: 'percentage' },
  { label: 'مبلغ ثابت', value: 'fixed' },
]

const discounts = ref([])
const total = ref(0)
const page = ref(1)
const limit = 20
const loading = ref(true)

const modalOpen = ref(false)
const editing = ref(null)
const saving = ref(false)
const form = ref(emptyDiscountForm())

const confirmOpen = ref(false)
const deleting = ref(false)
const toDelete = ref(null)

const emptyForm = emptyDiscountForm
const preview = computed(() => discountPreview(form.value))
// The advanced section opens by itself when an existing discount uses any of it.
const advancedOpen = ref(false)

function dateRange(row) {
  if (row.startDate && row.endDate) return `${formatDate(row.startDate)} تا ${formatDate(row.endDate)}`
  if (row.startDate) return `از ${formatDate(row.startDate)}`
  if (row.endDate) return `تا ${formatDate(row.endDate)}`
  return 'بدون محدودیت'
}

function statusOf(row) {
  if (!row.isActive) return { label: 'غیرفعال', variant: 'neutral' }
  if (row.endDate && new Date(row.endDate) < new Date()) return { label: 'پایان‌یافته', variant: 'neutral' }
  if (row.startDate && new Date(row.startDate) > new Date()) return { label: 'زمان‌بندی‌شده', variant: 'pending' }
  return { label: 'فعال', variant: 'success' }
}

async function fetchDiscounts() {
  loading.value = true
  try {
    const { data } = await discountService.list({ page: page.value, limit })
    discounts.value = data?.items ?? data?.discounts ?? []
    total.value = data?.total ?? discounts.value.length
  } catch {
    discounts.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function openCreate() {
  editing.value = null
  form.value = emptyForm()
  advancedOpen.value = false
  modalOpen.value = true
}

function openEdit(row) {
  editing.value = row
  form.value = formFromDiscount(row)
  advancedOpen.value = !!(row.code || row.maxDiscountAmount || row.minOrderAmount || (row.brandIds || []).length)
  modalOpen.value = true
}

async function submit() {
  const problems = validateDiscountForm(form.value)
  if (problems.length) return toast.error(problems.slice(0, 3).join('، '))

  saving.value = true
  try {
    const payload = buildDiscountPayload(form.value)
    if (editing.value) await discountService.update(editing.value._id, payload)
    else await discountService.create(payload)
    modalOpen.value = false
    toast.success(editing.value ? 'تخفیف ذخیره شد' : 'تخفیف ایجاد شد؛ تا یک دقیقه دیگر در سایت اعمال می‌شود')
    await fetchDiscounts()
  } catch {
    // The server's reason is shown by the global toast; keep the dialog open so nothing is lost.
  } finally {
    saving.value = false
  }
}

async function toggle(row) {
  try {
    await discountService.toggle(row._id)
    toast.success(row.isActive ? 'تخفیف غیرفعال شد' : 'تخفیف فعال شد')
    await fetchDiscounts()
  } catch {
    /* global toast */
  }
}

function confirmDelete(row) {
  toDelete.value = row
  confirmOpen.value = true
}

async function handleDelete() {
  if (!toDelete.value) return
  deleting.value = true
  try {
    await discountService.remove(toDelete.value._id)
    confirmOpen.value = false
    toast.success('تخفیف حذف شد')
    await fetchDiscounts()
  } catch {
    /* global toast */
  } finally {
    deleting.value = false
    toDelete.value = null
  }
}

watch(page, fetchDiscounts)
onMounted(fetchDiscounts)
</script>

<style scoped>
.discounts { display: flex; flex-direction: column; gap: 20px; }
.discounts__head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.discounts__title { font-size: 20px; font-weight: 700; color: var(--text-primary); }
.discounts__title-cell { display: flex; flex-direction: column; gap: 2px; }
.discounts__title-text { font-weight: 600; color: var(--text-primary); }
.discounts__code { font-size: 11px; font-weight: 700; color: var(--brand-text); direction: ltr; text-align: start; }
.discounts__row-actions { display: flex; justify-content: flex-end; gap: 4px; }
.discounts__form { display: flex; flex-direction: column; gap: 14px; }
.discounts__row { display: flex; gap: 12px; }
.discounts__row > * { flex: 1; }
.discounts__checkbox { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--text-primary); }
.discounts__dates { font-size: 12px; color: var(--text-secondary); white-space: nowrap; }
.discounts__field { display: flex; flex-direction: column; gap: 10px; }
.discounts__label { font-size: 12.5px; font-weight: 600; color: var(--text-secondary); }
.discounts__tabs { display: flex; padding: 4px; gap: 4px; border-radius: 12px; background: var(--glass); border: 1px solid var(--glass-border); }
.discounts__tab { flex: 1; padding: 9px 10px; border-radius: 9px; border: 0; font-size: 13px; font-weight: 600; font-family: inherit; color: var(--text-secondary); background: none; cursor: pointer; }
.discounts__tab.is-on { color: #fff; background: var(--brand-dark); }
.discounts__preview { font-size: 12.5px; color: var(--text-secondary); }
.discounts__preview strong { color: var(--brand-text); }
.discounts__advanced { border-radius: 12px; border: 1px solid var(--glass-border); background: var(--glass); }
.discounts__advanced summary { padding: 11px 14px; font-size: 13px; font-weight: 600; color: var(--text-primary); cursor: pointer; }
.discounts__advanced-body { display: flex; flex-direction: column; gap: 14px; padding: 4px 14px 14px; }
.discounts__hint { margin-top: -6px; font-size: 12px; line-height: 1.7; color: var(--text-secondary); }
.discounts__form-actions { display: flex; gap: 10px; margin-top: 6px; }
</style>
