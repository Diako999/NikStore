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
        <template #cell-isActive="{ row }">
          <AdminButton variant="ghost" size="sm" @click="toggle(row)">
            <AdminBadge :variant="row.isActive ? 'success' : 'neutral'">{{ row.isActive ? 'فعال' : 'غیرفعال' }}</AdminBadge>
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

    <AdminModal v-model="modalOpen" :title="editing ? 'ویرایش تخفیف' : 'تخفیف جدید'" width="560px">
      <form class="discounts__form" novalidate @submit.prevent="submit">
        <AdminInput v-model="form.title" label="عنوان" />
        <AdminTextarea v-model="form.description" label="توضیحات (اختیاری)" :rows="2" :maxlength="500" />
        <div class="discounts__row">
          <AdminSelect v-model="form.discountType" label="نوع تخفیف" :options="typeOptions" />
          <AdminInput
            v-model.number="form.value"
            type="number"
            :label="form.discountType === 'percentage' ? 'درصد تخفیف (۱ تا ۱۰۰)' : 'مبلغ تخفیف (تومان)'"
          />
        </div>
        <AdminInput
          v-if="form.discountType === 'percentage'"
          v-model.number="form.maxDiscountAmount"
          type="number"
          label="سقف مبلغ تخفیف (اختیاری)"
        />
        <AdminInput v-model="form.code" label="کد تخفیف (خالی = تخفیف خودکار بدون نیاز به کد)" />

        <AdminSelect v-model="form.targetType" label="شمول" :options="targetOptions" />
        <TargetPicker
          v-if="form.targetType !== 'all'"
          v-model:product-ids="form.productIds"
          v-model:category-ids="form.categoryIds"
          v-model:brand-ids="form.brandIds"
          :target-type="form.targetType"
        />

        <div class="discounts__row">
          <AdminInput v-model="form.startDate" type="date" label="تاریخ شروع (اختیاری)" />
          <AdminInput v-model="form.endDate" type="date" label="تاریخ پایان (اختیاری)" />
        </div>
        <p class="discounts__hint">هر کدام از تاریخ‌ها را می‌توانید خالی بگذارید. تخفیف تا پایان روزِ «تاریخ پایان» اعمال می‌شود.</p>
        <AdminInput v-model.number="form.minOrderAmount" type="number" label="حداقل مبلغ سفارش (اختیاری)" />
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
import { onMounted, ref, watch } from 'vue'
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
import { formatNumber, formatPrice } from '../../utils/format'
import { toast } from '../../composables/useToast'
import {
  buildDiscountPayload, emptyDiscountForm, formFromDiscount, targetSummary, validateDiscountForm,
} from '../../utils/discountForm'
import TargetPicker from './components/TargetPicker.vue'

const columns = [
  { key: 'title', label: 'عنوان' },
  { key: 'value', label: 'مقدار' },
  { key: 'targetType', label: 'شمول' },
  { key: 'isActive', label: 'وضعیت' },
  { key: 'actions', label: '', width: '180px', align: 'end' },
]

const typeOptions = [
  { label: 'درصدی', value: 'percentage' },
  { label: 'مبلغ ثابت', value: 'fixed' },
]

const targetOptions = [
  { label: 'همه محصولات', value: 'all' },
  { label: 'محصولات خاص', value: 'products' },
  { label: 'دسته‌بندی‌ها', value: 'categories' },
  { label: 'برندها', value: 'brands' },
  { label: 'برند و دسته‌بندی', value: 'brand_category' },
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
  modalOpen.value = true
}

function openEdit(row) {
  editing.value = row
  form.value = formFromDiscount(row)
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
.discounts__code { font-size: 11px; font-weight: 700; color: var(--brand); direction: ltr; text-align: start; }
.discounts__row-actions { display: flex; justify-content: flex-end; gap: 4px; }
.discounts__form { display: flex; flex-direction: column; gap: 14px; }
.discounts__row { display: flex; gap: 12px; }
.discounts__row > * { flex: 1; }
.discounts__checkbox { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--text-primary); }
.discounts__hint { margin-top: -6px; font-size: 12px; line-height: 1.7; color: var(--text-secondary); }
.discounts__form-actions { display: flex; gap: 10px; margin-top: 6px; }
</style>
