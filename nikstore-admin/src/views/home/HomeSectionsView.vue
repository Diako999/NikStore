<template>
  <div class="home-sections">
    <div class="home-sections__head">
      <div>
        <h1 class="home-sections__title">صفحه اصلی</h1>
        <p class="home-sections__hint">
          هر بخشی که اینجا باشد در صفحه اصلی سایت نمایش داده می‌شود، به همین ترتیب. بخشی را حذف یا پنهان کنید تا از سایت برداشته شود،
          و هر زمان خواستید دوباره اضافه‌اش کنید.
        </p>
      </div>
      <AdminButton icon="plus" @click="openCreate">افزودن بخش</AdminButton>
    </div>

    <AdminCard flush>
      <AdminTable :columns="columns" :rows="sections" :loading="loading">
        <template #cell-title="{ row }">
          <div class="home-sections__name">
            <strong>{{ row.type === 'products' ? row.title : typeInfo(row.type).label }}</strong>
            <span class="home-sections__detail">{{ detail(row) }}</span>
          </div>
        </template>
        <template #cell-isActive="{ row }">
          <AdminButton variant="ghost" size="sm" @click="toggle(row)">
            <AdminBadge :variant="row.isActive ? 'success' : 'neutral'">{{ row.isActive ? 'نمایش' : 'پنهان' }}</AdminBadge>
          </AdminButton>
        </template>
        <template #cell-order="{ index }">
          <div class="home-sections__order">
            <button type="button" class="home-sections__order-btn" :disabled="index === 0" aria-label="بالا" @click="move(index, -1)">
              <AppIcon name="chevron-up" :size="14" />
            </button>
            <button type="button" class="home-sections__order-btn" :disabled="index === sections.length - 1" aria-label="پایین" @click="move(index, 1)">
              <AppIcon name="chevron-down" :size="14" />
            </button>
          </div>
        </template>
        <template #cell-actions="{ row }">
          <div class="home-sections__row-actions">
            <AdminButton v-if="canEdit(row)" variant="ghost" size="sm" icon="edit" @click="openEdit(row)">ویرایش</AdminButton>
            <AdminButton variant="cancel" size="sm" icon="trash" @click="confirmDelete(row)">حذف</AdminButton>
          </div>
        </template>
        <template #empty>صفحه اصلی خالی است؛ با «افزودن بخش» شروع کنید</template>
      </AdminTable>
    </AdminCard>

    <AdminModal v-model="modalOpen" :title="editing ? 'ویرایش بخش' : 'افزودن بخش'" width="520px">
      <form class="home-sections__form" @submit.prevent="submit">
        <AdminSelect v-if="!editing" v-model="form.type" label="نوع بخش" :options="typeOptions" />
        <p v-if="typeInfo(form.type).help" class="home-sections__help">{{ typeInfo(form.type).help }}</p>

        <template v-if="form.type === 'products'">
          <AdminInput v-model="form.title" label="عنوان بخش (مثلاً «کفش‌های ورزشی»)" />
          <AdminSelect v-model="form.source" label="محصولات از کجا بیایند؟" :options="sourceOptions" />
          <AdminSelect
            v-if="form.source === 'category'"
            v-model="form.categoryId"
            label="دسته‌بندی"
            placeholder="انتخاب دسته‌بندی"
            :options="categoryOptions"
          />
          <AdminSelect
            v-if="form.source === 'brand'"
            v-model="form.brandId"
            label="برند"
            placeholder="انتخاب برند"
            :options="brandOptions"
          />
          <div class="home-sections__row">
            <AdminSelect v-model="form.layout" label="نحوه نمایش" :options="layoutOptions" />
            <AdminInput v-model="form.limit" type="number" label="تعداد محصول (۲ تا ۱۲)" />
          </div>
        </template>
        <AdminInput v-else-if="hasTitle(form.type)" v-model="form.title" label="عنوان بخش" />

        <label class="home-sections__checkbox">
          <input v-model="form.isActive" type="checkbox">
          نمایش در صفحه اصلی
        </label>
        <div class="home-sections__form-actions">
          <AdminButton type="submit" :loading="saving">{{ editing ? 'ذخیره' : 'افزودن' }}</AdminButton>
          <AdminButton variant="cancel" type="button" @click="modalOpen = false">انصراف</AdminButton>
        </div>
      </form>
    </AdminModal>

    <AdminConfirm
      v-model="confirmOpen"
      title="حذف بخش"
      :message="`«${toDelete ? (toDelete.type === 'products' ? toDelete.title : typeInfo(toDelete.type).label) : ''}» از صفحه اصلی برداشته شود؟ هر زمان بخواهید می‌توانید دوباره اضافه‌اش کنید.`"
      danger
      :loading="deleting"
      @confirm="handleDelete"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import AdminCard from '../../components/common/AdminCard.vue'
import AdminTable from '../../components/common/AdminTable.vue'
import AdminButton from '../../components/common/AdminButton.vue'
import AdminBadge from '../../components/common/AdminBadge.vue'
import AdminModal from '../../components/common/AdminModal.vue'
import AdminInput from '../../components/common/AdminInput.vue'
import AdminSelect from '../../components/common/AdminSelect.vue'
import AdminConfirm from '../../components/common/AdminConfirm.vue'
import AppIcon from '../../components/icons/AppIcon.vue'
import { homeSectionService } from '../../services/home-section.service'
import { categoryService } from '../../services/category.service'
import { brandService } from '../../services/brand.service'
import { toast } from '../../composables/useToast'

// Mirrors HOME_BLOCK_TYPES in nikstore/src/modules/home-section/entities/home-section.schema.ts
const BLOCK_TYPES = {
  search: { label: 'نوار جستجو', help: '' },
  categories: { label: 'دسته‌بندی‌های اصلی (زنانه / مردانه / بچگانه)', help: '' },
  offer: { label: 'فروش ویژه با شمارش معکوس', help: 'محتوا از منوی «فروش ویژه» می‌آید؛ وقتی فروش ویژه‌ای فعال نباشد دیده نمی‌شود.' },
  products: { label: 'بخش محصولات', help: 'می‌توانید هر چند بخش بخواهید اضافه کنید؛ مثلاً یکی برای هر دسته‌بندی.' },
  banners: { label: 'بنرها', help: 'تصاویر از منوی «بنرها» می‌آیند.' },
  brands: { label: 'برندها', help: 'برندها از منوی «برندها» می‌آیند.' },
  blog: { label: 'آخرین مطالب وبلاگ', help: 'مطالب از منوی «وبلاگ» می‌آیند.' },
  trust: { label: 'نوار اعتماد (ضمانت اصالت و …)', help: '' },
}
const TITLED = ['brands', 'blog']
const SOURCE_LABELS = { newest: 'جدیدترین محصولات', bestseller: 'پرفروش‌ترین‌ها', category: 'محصولات یک دسته‌بندی', brand: 'محصولات یک برند' }

const typeInfo = (type) => BLOCK_TYPES[type] || { label: type, help: '' }
const hasTitle = (type) => TITLED.includes(type)
const canEdit = (row) => row.type === 'products' || hasTitle(row.type)

const columns = [
  { key: 'title', label: 'بخش' },
  { key: 'isActive', label: 'وضعیت' },
  { key: 'order', label: 'ترتیب', width: '80px', align: 'center' },
  { key: 'actions', label: '', width: '180px', align: 'end' },
]

const sourceOptions = Object.entries(SOURCE_LABELS).map(([value, label]) => ({ value, label }))
const layoutOptions = [
  { value: 'row', label: 'ردیف کشویی' },
  { value: 'grid', label: 'شبکه دو ستونه' },
]

const sections = ref([])
const loading = ref(true)
const categories = ref([])
const brands = ref([])

const modalOpen = ref(false)
const editing = ref(null)
const saving = ref(false)
const form = ref(emptyForm())

const confirmOpen = ref(false)
const deleting = ref(false)
const toDelete = ref(null)

const categoryOptions = computed(() => categories.value.map((c) => ({ value: c._id, label: c.name })))
const brandOptions = computed(() => brands.value.map((b) => ({ value: b._id, label: b.name })))

// Blocks other than product sections can exist only once, so only the ones still missing are offered.
const typeOptions = computed(() => {
  const present = new Set(sections.value.map((s) => s.type))
  return Object.entries(BLOCK_TYPES)
    .filter(([type]) => type === 'products' || !present.has(type))
    .map(([value, info]) => ({ value, label: info.label }))
})

function emptyForm() {
  return { type: 'products', title: '', source: 'newest', categoryId: '', brandId: '', layout: 'row', limit: 6, isActive: true }
}

function detail(row) {
  if (row.type !== 'products') return hasTitle(row.type) && row.title ? `عنوان: ${row.title}` : typeInfo(row.type).help
  const src = SOURCE_LABELS[row.source] || row.source
  let extra = ''
  if (row.source === 'category') extra = ` — ${categories.value.find((c) => c._id === String(row.categoryId))?.name || 'دسته‌بندی حذف شده'}`
  if (row.source === 'brand') extra = ` — ${brands.value.find((b) => b._id === String(row.brandId))?.name || 'برند حذف شده'}`
  return `${src}${extra} · ${row.layout === 'grid' ? 'شبکه' : 'ردیف'} · ${row.limit} محصول`
}

async function fetchSections() {
  loading.value = true
  try {
    const { data } = await homeSectionService.adminList()
    sections.value = data ?? []
  } catch {
    sections.value = []
  } finally {
    loading.value = false
  }
}

async function fetchChoices() {
  try {
    const [c, b] = await Promise.all([categoryService.list(), brandService.list()])
    categories.value = Array.isArray(c.data) ? c.data : c.data?.items ?? []
    brands.value = Array.isArray(b.data) ? b.data : b.data?.items ?? []
  } catch {
    /* the pickers just stay empty */
  }
}

function openCreate() {
  editing.value = null
  form.value = emptyForm()
  modalOpen.value = true
}

function openEdit(row) {
  editing.value = row
  form.value = {
    ...emptyForm(),
    type: row.type,
    title: row.title || '',
    source: row.source || 'newest',
    categoryId: row.categoryId ? String(row.categoryId) : '',
    brandId: row.brandId ? String(row.brandId) : '',
    layout: row.layout || 'row',
    limit: row.limit ?? 6,
    isActive: row.isActive,
  }
  modalOpen.value = true
}

async function submit() {
  const f = form.value
  const title = (f.title || '').trim()
  const payload = { isActive: f.isActive }
  if (f.type === 'products') {
    if (!title) return toast.error('عنوان بخش را وارد کنید')
    if (f.source === 'category' && !f.categoryId) return toast.error('یک دسته‌بندی انتخاب کنید')
    if (f.source === 'brand' && !f.brandId) return toast.error('یک برند انتخاب کنید')
    const limit = Number(f.limit)
    if (!Number.isInteger(limit) || limit < 2 || limit > 12) return toast.error('تعداد محصول باید بین ۲ تا ۱۲ باشد')
    Object.assign(payload, { title, source: f.source, layout: f.layout, limit })
    if (f.source === 'category') payload.categoryId = f.categoryId
    if (f.source === 'brand') payload.brandId = f.brandId
  } else if (hasTitle(f.type)) {
    payload.title = title
  }

  saving.value = true
  try {
    if (editing.value) await homeSectionService.update(editing.value._id, payload)
    else await homeSectionService.create({ type: f.type, ...payload })
    modalOpen.value = false
    toast.success(editing.value ? 'ذخیره شد' : 'بخش اضافه شد؛ تا یک دقیقه دیگر در صفحه اصلی سایت دیده می‌شود')
    await fetchSections()
  } catch {
    // The server's reason is shown by the global toast; keep the dialog open so nothing is lost.
  } finally {
    saving.value = false
  }
}

async function toggle(row) {
  try {
    await homeSectionService.update(row._id, { isActive: !row.isActive })
    await fetchSections()
  } catch {
    /* reported by the global toast */
  }
}

async function move(index, delta) {
  const target = index + delta
  if (target < 0 || target >= sections.value.length) return
  const items = sections.value.slice()
  const [item] = items.splice(index, 1)
  items.splice(target, 0, item)
  sections.value = items
  try {
    await homeSectionService.reorder(items.map((s) => s._id))
  } catch {
    await fetchSections()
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
    await homeSectionService.remove(toDelete.value._id)
    confirmOpen.value = false
    toast.success('از صفحه اصلی برداشته شد')
    await fetchSections()
  } catch {
    // reported by the global error toast
  } finally {
    deleting.value = false
    toDelete.value = null
  }
}

onMounted(() => {
  fetchSections()
  fetchChoices()
})
</script>

<style scoped>
.home-sections { display: flex; flex-direction: column; gap: 20px; }
.home-sections__head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.home-sections__title { font-size: 20px; font-weight: 700; color: var(--text-primary); }
.home-sections__hint { font-size: 12.5px; color: var(--text-secondary); line-height: 1.8; margin-top: 4px; max-width: 640px; }
.home-sections__name { display: flex; flex-direction: column; gap: 2px; color: var(--text-primary); }
.home-sections__detail { font-size: 11.5px; color: var(--text-secondary); }
.home-sections__order { display: flex; flex-direction: column; gap: 2px; align-items: center; }
.home-sections__order-btn {
  width: 22px; height: 22px; border-radius: 6px; border: 1px solid var(--glass-border);
  background: var(--glass); color: var(--text-secondary); display: flex; align-items: center; justify-content: center; cursor: pointer;
}
.home-sections__order-btn:disabled { opacity: .35; cursor: not-allowed; }
.home-sections__row-actions { display: flex; justify-content: flex-end; gap: 4px; }
.home-sections__form { display: flex; flex-direction: column; gap: 14px; }
.home-sections__help { font-size: 12px; color: var(--text-secondary); line-height: 1.7; }
.home-sections__row { display: flex; gap: 12px; }
.home-sections__row > * { flex: 1; }
.home-sections__checkbox { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--text-primary); }
.home-sections__form-actions { display: flex; gap: 10px; margin-top: 6px; }
</style>
