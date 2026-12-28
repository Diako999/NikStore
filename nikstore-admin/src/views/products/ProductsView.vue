<template>
  <div class="products-view">
    <div class="products-view__header">
      <h1 class="products-view__title">محصولات</h1>
      <AdminButton icon="plus" @click="router.push('/products/new')">افزودن محصول</AdminButton>
    </div>

    <AdminCard>
      <ProductFilters v-model="filters" :categories="categories" />
    </AdminCard>

    <AdminCard flush>
      <AdminTable :columns="columns" :rows="products" :loading="loading">
        <template #cell-thumbnail="{ row }">
          <a
            v-if="row.slug"
            :href="storefrontProductUrl(row.slug)"
            target="_blank"
            rel="noopener"
            class="products-view__thumb-link"
            :title="'مشاهده در سایت: ' + row.name"
          >
            <img
              v-if="row.thumbnail || row.images?.[0]"
              :src="row.thumbnail || row.images[0]"
              class="products-view__thumb"
              :alt="row.name"
            >
            <div v-else class="products-view__thumb products-view__thumb--empty">
              <AppIcon name="image" :size="16" />
            </div>
          </a>
        </template>
        <template #cell-name="{ row }">
          <div class="products-view__name">{{ row.name }}</div>
          <div class="products-view__slug">{{ row.slug }}</div>
        </template>
        <template #cell-category="{ row }">{{ row.category?.name || '—' }}</template>
        <template #cell-price="{ row }">
          <span v-if="row.minPrice === row.maxPrice">{{ formatPrice(row.minPrice) }}</span>
          <span v-else>{{ formatPrice(row.minPrice) }} تا {{ formatPrice(row.maxPrice) }}</span>
        </template>
        <template #cell-totalStock="{ value }">
          <AdminBadge :variant="value > 0 ? 'success' : 'danger'">{{ formatNumber(value) }} عدد</AdminBadge>
        </template>
        <template #cell-status="{ value }">
          <AdminBadge :variant="statusVariant(value)">{{ statusLabel(value) }}</AdminBadge>
        </template>
        <template #cell-actions="{ row }">
          <div class="products-view__actions">
            <button type="button" class="products-view__icon-btn" title="ویرایش" @click="router.push(`/products/${row._id}/edit`)">
              <AppIcon name="edit" :size="16" />
            </button>
            <button type="button" class="products-view__copy-btn" title="ساخت کپی از این محصول" @click="openDuplicate(row)">
              <AppIcon name="copy" :size="15" />
              <span>کپی</span>
            </button>
            <button type="button" class="products-view__icon-btn products-view__icon-btn--danger" title="حذف" @click="confirmRemove(row)">
              <AppIcon name="trash" :size="16" />
            </button>
          </div>
        </template>
      </AdminTable>
    </AdminCard>

    <AdminPagination v-model:page="page" :page-size="limit" :total="total" @update:page="load" />

    <AdminModal v-model="dupOpen" title="ساخت کپی از محصول" width="440px">
      <div class="products-view__dup">
        <p class="products-view__dup-text">
          یک نسخه‌ی پیش‌نویس از «{{ dupProduct?.name }}» ساخته می‌شود (با همان تصاویر، دسته‌بندی، برچسب‌ها، مشخصات و قیمت‌ها)
          و صفحه‌ی ویرایش آن باز می‌شود تا تغییرات را وارد کنید. محصول تا زمانی که منتشر نکنید در فروشگاه دیده نمی‌شود.
        </p>
        <label class="products-view__dup-check">
          <input v-model="dupResetStock" type="checkbox">
          موجودی همه‌ی تنوع‌ها صفر شود (بعداً موجودی واقعی را وارد می‌کنم)
        </label>
        <div class="products-view__dup-actions">
          <AdminButton :loading="duplicating" @click="handleDuplicate">ساخت کپی و ویرایش</AdminButton>
          <AdminButton variant="cancel" :disabled="duplicating" @click="dupOpen = false">انصراف</AdminButton>
        </div>
      </div>
    </AdminModal>

    <AdminConfirm
      v-model="confirmOpen"
      title="حذف محصول"
      :message="`آیا از حذف «${pendingProduct?.name}» مطمئن هستید؟ این عملیات قابل بازگشت نیست.`"
      danger
      :loading="removing"
      @confirm="handleRemove"
    />
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AdminCard from '../../components/common/AdminCard.vue'
import AdminTable from '../../components/common/AdminTable.vue'
import AdminBadge from '../../components/common/AdminBadge.vue'
import AdminButton from '../../components/common/AdminButton.vue'
import AdminPagination from '../../components/common/AdminPagination.vue'
import AdminConfirm from '../../components/common/AdminConfirm.vue'
import AdminModal from '../../components/common/AdminModal.vue'
import AppIcon from '../../components/icons/AppIcon.vue'
import ProductFilters from './components/ProductFilters.vue'
import { productService } from '../../services/product.service'
import { categoryService } from '../../services/category.service'
import { formatPrice, formatNumber } from '../../utils/format'
import { toast } from '../../composables/useToast'
import { storefrontProductUrl } from '../../utils/storefront'

const router = useRouter()

const columns = [
  { key: 'thumbnail', label: '', width: '56px' },
  { key: 'name', label: 'محصول' },
  { key: 'category', label: 'دسته‌بندی' },
  { key: 'price', label: 'قیمت' },
  { key: 'totalStock', label: 'موجودی' },
  { key: 'status', label: 'وضعیت' },
  { key: 'actions', label: '', width: '190px', align: 'end' },
]

const products = ref([])
const categories = ref([])
const loading = ref(true)
const page = ref(1)
const limit = ref(20)
const total = ref(0)
const filters = ref({ search: '', category: '', status: '' })

const confirmOpen = ref(false)
const pendingProduct = ref(null)
const removing = ref(false)

const dupOpen = ref(false)
const dupProduct = ref(null)
const dupResetStock = ref(true)
const duplicating = ref(false)

function statusLabel(status) {
  return { active: 'در حال فروش', draft: 'پیش‌نویس', inactive: 'غیرفعال' }[status] || status
}
function statusVariant(status) {
  return { active: 'success', draft: 'pending', inactive: 'neutral' }[status] || 'neutral'
}

async function load() {
  loading.value = true
  try {
    const { data } = await productService.adminList({
      page: page.value,
      limit: limit.value,
      search: filters.value.search || undefined,
      category: filters.value.category || undefined,
      status: filters.value.status || undefined,
    })
    products.value = data?.products ?? []
    total.value = data?.total ?? 0
  } catch {
    products.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

async function loadCategories() {
  try {
    const { data } = await categoryService.list()
    categories.value = data ?? []
  } catch {
    categories.value = []
  }
}

function openDuplicate(row) {
  dupProduct.value = row
  dupResetStock.value = true
  dupOpen.value = true
}

async function handleDuplicate() {
  // One click = one copy: ignore further clicks while the request is running.
  if (!dupProduct.value || duplicating.value) return
  duplicating.value = true
  try {
    const { data } = await productService.duplicate(dupProduct.value._id, { resetStock: dupResetStock.value })
    dupOpen.value = false
    toast.success('کپی ساخته شد (پیش‌نویس)؛ تغییرات لازم را وارد کنید')
    if (data?._id) await router.push(`/products/${data._id}/edit`)
    else await load()
  } catch {
    // The reason is shown by the global error toast; the dialog stays open so nothing is lost.
  } finally {
    duplicating.value = false
  }
}

function confirmRemove(row) {
  pendingProduct.value = row
  confirmOpen.value = true
}

async function handleRemove() {
  if (!pendingProduct.value) return
  removing.value = true
  try {
    await productService.remove(pendingProduct.value._id)
    confirmOpen.value = false
    toast.success('حذف شد')
    await load()
  } catch {
    // The failure is reported by the global error toast; nothing else to undo here.
  } finally {
    removing.value = false
  }
}

let debounceTimer = null
function onFiltersChange() {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    page.value = 1
    load()
  }, 150)
}

watch(filters, onFiltersChange, { deep: true })

onMounted(() => {
  load()
  loadCategories()
})
</script>

<style scoped>
.products-view {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.products-view__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.products-view__title {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
}
.products-view__thumb-link { display: block; width: 40px; height: 40px; border-radius: 8px; }
.products-view__thumb-link:hover .products-view__thumb { filter: brightness(1.08); outline: 2px solid var(--brand-light, #6EB082); }
.products-view__thumb {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  object-fit: cover;
  display: block;
}
.products-view__thumb--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--glass);
  border: 1px solid var(--glass-border);
  color: var(--text-disabled);
}
.products-view__name {
  font-weight: 600;
  color: var(--text-primary);
}
.products-view__slug {
  font-size: 11px;
  color: var(--text-secondary);
}
.products-view__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}
.products-view__icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  color: var(--text-secondary);
  background: transparent;
  border: 1px solid var(--glass-border);
  cursor: pointer;
}
.products-view__icon-btn:hover {
  background: var(--glass);
  color: var(--text-primary);
}
.products-view__copy-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 10px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  font-family: inherit;
  color: var(--brand-text);
  background: transparent;
  border: 1px solid var(--brand-text);
  cursor: pointer;
}
.products-view__copy-btn:hover { background: var(--brand-dark); color: #fff; }
.products-view__dup { display: flex; flex-direction: column; gap: 14px; }
.products-view__dup-text { font-size: 13px; line-height: 1.9; color: var(--text-secondary); }
.products-view__dup-check { display: flex; align-items: flex-start; gap: 8px; font-size: 13px; line-height: 1.7; color: var(--text-primary); cursor: pointer; }
.products-view__dup-check input { margin-top: 4px; width: 16px; height: 16px; accent-color: var(--brand); }
.products-view__dup-actions { display: flex; gap: 10px; }
.products-view__icon-btn--danger:hover {
  color: #D9534F;
  border-color: #D9534F;
}
</style>
