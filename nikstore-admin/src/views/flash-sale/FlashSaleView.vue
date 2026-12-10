<template>
  <div class="flash">
    <div class="flash__head">
      <h1 class="flash__title">فروش ویژه</h1>
      <AdminBadge v-if="!loading" :variant="status.live ? 'success' : 'neutral'">{{ status.text }}</AdminBadge>
    </div>

    <AdminCard>
      <p v-if="loading" class="flash__hint">در حال بارگذاری…</p>
      <form v-else class="flash__form" novalidate @submit.prevent="submit">
        <p class="flash__hint">
          این کادر با شمارش معکوس در صفحه اصلی دیده می‌شود. مشتری با زدن روی آن صفحه‌ی محصولات فروش ویژه را می‌بیند و
          تخفیف روی همان محصولات (در کارت، صفحه محصول، سبد خرید و سفارش) اعمال می‌شود.
        </p>

        <label class="flash__check">
          <input v-model="form.isVisible" type="checkbox">
          نمایش در سایت و اعمال تخفیف
        </label>

        <AdminInput v-model="form.title" label="عنوان" :maxlength="100" />
        <AdminInput v-model="form.subtitle" label="متن زیر عنوان (خالی = ساخته می‌شود از درصد تخفیف)" :maxlength="200" />

        <div class="flash__row">
          <AdminSelect v-model="form.discountType" label="نوع تخفیف" :options="typeOptions" />
          <AdminInput
            v-model.number="form.value"
            type="number"
            :label="form.discountType === 'percentage' ? 'درصد تخفیف (۱ تا ۱۰۰)' : 'مبلغ تخفیف (تومان)'"
          />
        </div>

        <AdminInput v-model="form.endDate" type="datetime-local" label="پایان فروش ویژه (زمان شمارش معکوس؛ خالی = بدون پایان)" />

        <div class="flash__field">
          <span class="flash__label">محصولات این فروش ویژه</span>
          <TargetPicker
            v-model:product-ids="form.productIds"
            v-model:category-ids="form.categoryIds"
            section="targets"
          />
          <p class="flash__hint">می‌توانید از صفحه ویرایش هر محصول هم آن را به فروش ویژه اضافه کنید.</p>
        </div>

        <div class="flash__actions">
          <AdminButton type="submit" :loading="saving">ذخیره</AdminButton>
        </div>
      </form>
    </AdminCard>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import AdminCard from '../../components/common/AdminCard.vue'
import AdminButton from '../../components/common/AdminButton.vue'
import AdminBadge from '../../components/common/AdminBadge.vue'
import AdminInput from '../../components/common/AdminInput.vue'
import AdminSelect from '../../components/common/AdminSelect.vue'
import TargetPicker from '../discounts/components/TargetPicker.vue'
import { discountService } from '../../services/discount.service'
import { toast } from '../../composables/useToast'
import {
  buildFlashSalePayload, emptyFlashSale, flashSaleFromRecord, flashSaleStatus, validateFlashSale,
} from '../../utils/flashSale'

const typeOptions = [
  { label: 'درصدی', value: 'percentage' },
  { label: 'مبلغ ثابت', value: 'fixed' },
]

const form = ref(emptyFlashSale())
const record = ref(null)
const loading = ref(true)
const saving = ref(false)
const status = computed(() => flashSaleStatus(record.value))

async function load() {
  try {
    const { data } = await discountService.getFlashSale()
    record.value = data || null
    form.value = flashSaleFromRecord(data)
  } catch {
    /* the global toast reports the failure */
  } finally {
    loading.value = false
  }
}

async function submit() {
  const problems = validateFlashSale(form.value)
  if (problems.length) return toast.error(problems.slice(0, 3).join('، '))
  saving.value = true
  try {
    const { data } = await discountService.saveFlashSale(buildFlashSalePayload(form.value))
    record.value = data
    form.value = flashSaleFromRecord(data)
    toast.success('فروش ویژه ذخیره شد؛ تا کمتر از یک دقیقه در سایت اعمال می‌شود')
  } catch {
    // The server's reason is shown by the global toast; the form keeps its values.
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.flash { display: flex; flex-direction: column; gap: 20px; max-width: 720px; }
.flash__head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.flash__title { font-size: 20px; font-weight: 700; color: var(--text-primary); }
.flash__form { display: flex; flex-direction: column; gap: 14px; }
.flash__hint { font-size: 12.5px; line-height: 1.8; color: var(--text-secondary); }
.flash__check { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; color: var(--text-primary); cursor: pointer; }
.flash__check input { width: 17px; height: 17px; accent-color: var(--brand-dark); }
.flash__row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }
@media (max-width: 640px) { .flash__row { grid-template-columns: minmax(0, 1fr); } }
.flash__field { display: flex; flex-direction: column; gap: 10px; }
.flash__label { font-size: 12.5px; font-weight: 600; color: var(--text-secondary); }
.flash__actions { display: flex; }
</style>
