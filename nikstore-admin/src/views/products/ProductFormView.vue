<template>
  <div class="product-form">
    <div class="product-form__header">
      <h1 class="product-form__title">{{ isEdit ? 'ویرایش محصول' : 'محصول جدید' }}</h1>
      <div class="product-form__header-actions">
        <AdminButton variant="cancel" @click="router.push('/products')">انصراف</AdminButton>
        <AdminButton :loading="saving" @click="handleSubmit">
          {{ isEdit ? 'ذخیره تغییرات' : 'ایجاد محصول' }}
        </AdminButton>
      </div>
    </div>

    <p v-if="loadError" class="product-form__error">{{ loadError }}</p>

    <div v-if="loading" class="product-form__loading">در حال بارگذاری...</div>

    <template v-else>
    <AdminTabs v-model="tab" :tabs="tabs" label="بخش‌های فرم محصول" />

    <div class="product-form__grid">
      <div class="product-form__main">
        <AdminCard v-show="tab === 'info'" title="اطلاعات پایه">
          <div class="product-form__row">
            <AdminInput label="نام محصول" v-model="form.name" placeholder="مثلاً پیراهن مردانه کلاسیک" :error="errors.name" @blur="autoSlug" />
            <AdminInput label="اسلاگ (URL)" v-model="form.slug" placeholder="اختیاری، خودکار ساخته می‌شود" />
          </div>
          <div class="product-form__row">
            <AdminSelect label="دسته‌بندی" v-model="form.category" placeholder="انتخاب دسته‌بندی" :options="categoryOptions" :error="errors.category" />
            <AdminSelect label="برند" v-model="form.brand" :options="brandOptions" />
          </div>
          <AdminTextarea label="توضیح کوتاه" v-model="form.shortDescription" :rows="2" placeholder="یک خط معرفی محصول برای لیست‌ها" />
          <AdminTextarea label="توضیحات کامل" v-model="form.description" :rows="6" placeholder="توضیحات کامل محصول" />
        </AdminCard>

        <AdminCard v-show="tab === 'media'" title="تصاویر محصول">
          <ImageUploader v-model="form.images" folder="products" />
        </AdminCard>

        <AdminCard v-show="tab === 'media'" title="ترکیب‌های رنگ و سایز (واریانت‌ها)">
          <VariantEditor v-model="form.variants" :colors="colors" />
        </AdminCard>

        <AdminCard v-show="tab === 'offers'" title="تخفیف این محصول">
          <label class="product-form__check">
            <input v-model="discount.enabled" type="checkbox">
            روی این محصول تخفیف اعمال شود
          </label>
          <template v-if="discount.enabled">
            <div class="product-form__tabs" role="tablist" aria-label="نوع تخفیف">
              <button
                v-for="t in discountTypes"
                :key="t.value"
                type="button"
                role="tab"
                class="product-form__tab"
                :class="{ 'is-on': discount.discountType === t.value }"
                :aria-selected="discount.discountType === t.value"
                @click="discount.discountType = t.value"
              >{{ t.label }}</button>
            </div>
            <AdminInput
              v-model.number="discount.value"
              type="number"
              :label="discount.discountType === 'percentage' ? 'درصد تخفیف (۱ تا ۱۰۰)' : 'مبلغ تخفیف (تومان)'"
            />
            <p v-if="discountPreview" class="product-form__hint product-form__preview">
              مثال: ارزان‌ترین ترکیب این محصول {{ formatPrice(discountPreview.original) }}
              ← بعد از تخفیف <strong>{{ formatPrice(discountPreview.final) }}</strong>
            </p>
            <div class="product-form__row">
              <AdminInput v-model="discount.startDate" type="date" label="تاریخ شروع (اختیاری)" />
              <AdminInput v-model="discount.endDate" type="date" label="تاریخ پایان (اختیاری)" />
            </div>
            <p class="product-form__hint">
              تخفیف روی همه‌ی ترکیب‌های این محصول اعمال می‌شود. تاریخ‌ها را می‌توانید خالی بگذارید؛ تخفیف تا پایان روزِ «تاریخ پایان» برقرار است.
              تخفیف‌های عمومی (دسته‌بندی، برند، همه‌ی محصولات) جدا از این در بخش «تخفیف‌ها» تنظیم می‌شوند و بهترین تخفیف برای مشتری اعمال می‌شود.
            </p>
          </template>
          <p v-else class="product-form__hint">برای ثبت تخفیف مخصوص همین محصول، تیک بالا را بزنید.</p>
          <p v-if="discountError" class="product-form__error">{{ discountError }}</p>
        </AdminCard>

        <AdminCard v-show="tab === 'specs'" title="مشخصات فنی">
          <div v-for="(spec, index) in form.specs" :key="index" class="product-form__spec-row">
            <AdminInput placeholder="ویژگی (مثلاً جنس)" v-model="spec.key" />
            <AdminInput placeholder="مقدار (مثلاً پنبه)" v-model="spec.value" />
            <AdminInput placeholder="واحد (اختیاری)" v-model="spec.unit" />
            <button type="button" class="product-form__spec-remove" @click="removeSpec(index)">
              <AppIcon name="close" :size="14" />
            </button>
          </div>
          <AdminButton variant="secondary" size="sm" icon="plus" @click="addSpec">افزودن ویژگی</AdminButton>
        </AdminCard>
      </div>

      <div class="product-form__side">
        <AdminCard title="وضعیت انتشار">
          <AdminSelect v-model="form.status" :options="statusOptions" />
        </AdminCard>

        <AdminCard v-show="tab === 'offers'" title="فروش ویژه">
          <template v-if="flashOffer">
            <label class="product-form__check">
              <input v-model="inFlashSale" type="checkbox">
              این محصول در فروش ویژه باشد
            </label>
            <p class="product-form__hint">«{{ flashOffer.title }}» — {{ flashStatusText }}</p>
            <p v-if="inFlashByCategory" class="product-form__hint">
              دسته‌بندی این محصول در فروش ویژه است، پس محصول حتی بدون این تیک هم در آن است.
            </p>
          </template>
          <p v-else class="product-form__hint">
            هنوز فروش ویژه‌ای تنظیم نشده است. اول از
            <RouterLink to="/flash-sale" class="product-form__link">صفحه فروش ویژه</RouterLink>
            آن را بسازید.
          </p>
        </AdminCard>

        <AdminCard v-show="tab === 'info'" title="برچسب‌ها">
          <TagPicker v-model="form.tags" />
          <p class="product-form__hint">از برچسب‌های ذخیره‌شده انتخاب کنید یا برچسب جدید بسازید؛ برچسب جدید برای دفعه‌ی بعد هم ذخیره می‌شود.</p>
        </AdminCard>

        <AdminCard v-show="tab === 'info'" title="وزن">
          <AdminInput type="number" v-model.number="form.weight" placeholder="وزن به گرم" />
        </AdminCard>
      </div>
    </div>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AdminCard from '../../components/common/AdminCard.vue'
import AdminInput from '../../components/common/AdminInput.vue'
import AdminSelect from '../../components/common/AdminSelect.vue'
import AdminTextarea from '../../components/common/AdminTextarea.vue'
import AdminButton from '../../components/common/AdminButton.vue'
import TagPicker from '../../components/common/TagPicker.vue'
import AdminTabs from '../../components/common/AdminTabs.vue'
import { splitTagList } from '../../utils/tags'
import { discountService } from '../../services/discount.service'
import { flashSaleStatus } from '../../utils/flashSale'
import {
  buildProductDiscountPayload, discountPreview as previewOf, emptyProductDiscount, lowestVariantPrice,
  productDiscountFromRow, validateProductDiscount,
} from '../../utils/discountForm'
import { formatPrice } from '../../utils/format'
import AppIcon from '../../components/icons/AppIcon.vue'
import ImageUploader from './components/ImageUploader.vue'
import VariantEditor from './components/VariantEditor.vue'
import { productService } from '../../services/product.service'
import { categoryService } from '../../services/category.service'
import { brandService } from '../../services/brand.service'
import { colorService } from '../../services/color.service'
import { toast } from '../../composables/useToast'
import { errorMessage } from '../../utils/errorMessage'

const route = useRoute()
const router = useRouter()

const productId = computed(() => route.params.id)
const isEdit = computed(() => !!productId.value)

// Long form → one section at a time. Cards use v-show, so every field stays mounted and a single
// save still sends the whole product whichever tab is open.
const tab = ref('info')
const tabs = computed(() => [
  { key: 'info', label: 'اطلاعات', alert: !!(errors.name || errors.category) },
  { key: 'media', label: 'تصاویر و ترکیب‌ها' },
  { key: 'offers', label: 'تخفیف و فروش ویژه', alert: !!discountError.value },
  { key: 'specs', label: 'مشخصات فنی' },
])

const loading = ref(true)
const loadError = ref('')
const saving = ref(false)
const errors = reactive({ name: '', category: '' })

const categories = ref([])
const brands = ref([])
const colors = ref([])
const slugTouched = ref(false)

// Membership in the store's special offer (saved after the product itself).
const flashOffer = ref(null)
const inFlashSale = ref(false)
const wasInFlashSale = ref(false)
const flashStatusText = computed(() => flashSaleStatus(flashOffer.value).text)
const inFlashByCategory = computed(() => (flashOffer.value?.targetIds || []).map(String).includes(String(form.category)))

async function loadFlashOffer() {
  try {
    const { data } = await discountService.getFlashSale({ silent: true })
    flashOffer.value = data || null
    wasInFlashSale.value = !!productId.value && (data?.productIds || []).map(String).includes(String(productId.value))
    inFlashSale.value = wasInFlashSale.value
  } catch {
    flashOffer.value = null
  }
}

async function saveFlashMembership(id) {
  if (!flashOffer.value || inFlashSale.value === wasInFlashSale.value) return
  await discountService.setFlashSaleProduct(id, inFlashSale.value)
  wasInFlashSale.value = inFlashSale.value
}

// The product's own discount (saved separately from the product, right after it).
const discount = reactive(emptyProductDiscount())
const hadDiscount = ref(false)
const discountError = ref('')
const discountTypes = [
  { label: 'درصدی', value: 'percentage' },
  { label: 'مبلغ ثابت', value: 'fixed' },
]
const discountPreview = computed(() =>
  discount.enabled ? previewOf(discount, lowestVariantPrice(form.variants)) : null,
)

const form = reactive({
  name: '',
  slug: '',
  category: '',
  brand: '',
  shortDescription: '',
  description: '',
  images: [],
  thumbnail: '',
  specs: [],
  variants: [],
  tags: [],
  weight: 0,
  status: 'draft',
})

const statusOptions = [
  { label: 'پیش‌نویس', value: 'draft' },
  { label: 'در حال فروش', value: 'active' },
  { label: 'غیرفعال', value: 'inactive' },
]

const categoryOptions = computed(() =>
  categories.value.map((category) => ({
    label: `${'ـ '.repeat(category.depth || 0)}${category.name}`,
    value: category._id,
  })),
)
const brandOptions = computed(() => [
  { label: 'بدون برند', value: '' },
  ...brands.value.map((brand) => ({ label: brand.name, value: brand._id })),
])

function slugify(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9؀-ۿ\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
}

function autoSlug() {
  if (!slugTouched.value && !form.slug) {
    form.slug = slugify(form.name)
  }
}

function addSpec() {
  form.specs.push({ key: '', value: '', unit: '' })
}
function removeSpec(index) {
  form.specs.splice(index, 1)
}

// Clear a field's message as soon as the field is fixed, instead of leaving it until the next submit.
watch(() => form.name, (v) => { if (v.trim()) errors.name = '' })
watch(() => form.category, (v) => { if (v) errors.category = '' })

function validate() {
  errors.name = form.name.trim() ? '' : 'نام محصول الزامی است'
  errors.category = form.category ? '' : 'انتخاب دسته‌بندی الزامی است'
  discountError.value = validateProductDiscount(discount)[0] || ''
  // Take the admin to the section that needs fixing instead of failing on a tab they cannot see.
  if (errors.name || errors.category) tab.value = 'info'
  else if (discountError.value) tab.value = 'offers'
  return !errors.name && !errors.category && !discountError.value
}

function buildPayload() {
  const tags = [...new Set(form.tags.map((t) => t.trim()).filter(Boolean))]

  const specs = form.specs.filter((s) => s.key.trim() && s.value.trim())

  const variants = form.variants.map((variant) => {
    const payload = {
      sku: variant.sku || undefined,
      price: Number(variant.price) || 0,
      comparePrice: variant.comparePrice ? Number(variant.comparePrice) : undefined,
      stock: Number(variant.stock) || 0,
      isActive: variant.isActive !== false,
      attributes: (variant.attributes || [])
        .filter((a) => a.value)
        .map((a) => ({ key: a.key, value: a.value })),
    }
    if (variant._id) payload._id = variant._id
    // The whole variant list is replaced on save, so carry over what this form has no field for.
    if (variant.costPrice != null) payload.costPrice = variant.costPrice
    if (variant.images?.length) payload.images = variant.images
    return payload
  })

  return {
    name: form.name.trim(),
    slug: form.slug ? slugify(form.slug) : undefined,
    category: form.category,
    // null / '' on purpose: leaving a field out would keep the old value.
    brand: form.brand || null,
    shortDescription: form.shortDescription || '',
    description: form.description || '',
    images: form.images,
    thumbnail: form.images[0] || '',
    specs,
    variants,
    tags,
    weight: Number(form.weight) || 0,
    status: form.status,
  }
}

async function saveOwnDiscount(id) {
  if (discount.enabled) {
    await productService.setDiscount(id, buildProductDiscountPayload(discount))
    hadDiscount.value = true
  } else if (hadDiscount.value) {
    await productService.removeDiscount(id)
    hadDiscount.value = false
  }
}

async function handleSubmit() {
  if (!validate()) return
  saving.value = true
  loadError.value = ''
  let savedId = productId.value
  try {
    const payload = buildPayload()
    if (isEdit.value) {
      await productService.update(productId.value, payload)
    } else {
      const { data } = await productService.create(payload)
      savedId = data?._id
    }
  } catch (err) {
    loadError.value = errorMessage(err)
    saving.value = false
    return
  }

  // The product is saved; now its own discount. A failure here must not look like the product was lost.
  try {
    if (savedId) {
      await saveOwnDiscount(savedId)
      await saveFlashMembership(savedId)
    }
  } catch (err) {
    toast.error(`محصول ذخیره شد، اما تخفیف یا فروش ویژه ذخیره نشد: ${errorMessage(err)}`)
    saving.value = false
    if (!isEdit.value && savedId) router.replace(`/products/${savedId}/edit`)
    return
  }
  toast.success(isEdit.value ? 'محصول ذخیره شد' : 'محصول ایجاد شد؛ تا کمتر از یک دقیقه دیگر در سایت دیده می‌شود')
  saving.value = false
  router.push('/products')
}

async function loadLookups() {
  const [categoriesRes, brandsRes, colorsRes] = await Promise.all([
    categoryService.list(),
    brandService.list(),
    colorService.list(),
  ])
  categories.value = categoriesRes.data ?? []
  brands.value = brandsRes.data ?? []
  colors.value = colorsRes.data ?? []
}

async function loadProduct() {
  if (!isEdit.value) return
  const { data } = await productService.getById(productId.value)
  form.name = data.name
  form.slug = data.slug
  form.category = data.category?._id || data.category
  form.brand = data.brand?._id || data.brand || ''
  form.shortDescription = data.shortDescription || ''
  form.description = data.description || ''
  form.images = data.images || []
  form.thumbnail = data.thumbnail || ''
  form.specs = (data.specs || []).map((s) => ({ ...s }))
  form.variants = (data.variants || []).map((v) => ({ ...v, attributes: (v.attributes || []).map((a) => ({ ...a })) }))
  form.tags = splitTagList(data.tags)
  form.weight = data.weight || 0
  form.status = data.status || 'draft'
  slugTouched.value = true
  try {
    const { data: own } = await productService.getDiscount(productId.value, { silent: true })
    hadDiscount.value = !!own
    Object.assign(discount, productDiscountFromRow(own))
  } catch {
    // no discount info — the card simply starts switched off
  }
}

onMounted(async () => {
  loadFlashOffer()
  loading.value = true
  try {
    await Promise.all([loadLookups(), loadProduct()])
  } catch (err) {
    loadError.value = err.response?.data?.message || 'بارگذاری اطلاعات با خطا مواجه شد'
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.product-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.product-form__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.product-form__title {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
}
.product-form__header-actions {
  display: flex;
  gap: 10px;
}
.product-form__error {
  font-size: 13px;
  color: var(--danger-text);
  background: rgba(217, 83, 79, .12);
  border: 1px solid rgba(217, 83, 79, .3);
  border-radius: 10px;
  padding: 12px 14px;
}
.product-form__loading {
  padding: 60px;
  text-align: center;
  color: var(--text-secondary);
}
.product-form__grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}
@media (max-width: 1180px) {
  .product-form__grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
.product-form__main,
.product-form__side {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.product-form__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 14px;
  margin-bottom: 14px;
}
@media (max-width: 640px) {
  .product-form__row {
    grid-template-columns: minmax(0, 1fr);
  }
}
.product-form__spec-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 100px 32px;
  gap: 10px;
  align-items: center;
  margin-bottom: 10px;
}
@media (max-width: 640px) {
  .product-form__spec-row {
    grid-template-columns: minmax(0, 1fr);
  }
}
.product-form__spec-remove {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  color: var(--text-secondary);
  background: var(--glass);
  border: 1px solid var(--glass-border);
  cursor: pointer;
}
.product-form__spec-remove:hover {
  color: var(--danger-text);
}
.product-form__hint {
  margin-top: 8px;
  font-size: 11.5px;
  color: var(--text-secondary);
}
.product-form__check { display: flex; align-items: center; gap: 8px; font-size: 13.5px; font-weight: 600; color: var(--text-primary); cursor: pointer; }
.product-form__check input { width: 17px; height: 17px; accent-color: var(--brand-dark); }
.product-form__tabs { display: flex; padding: 4px; gap: 4px; border-radius: 12px; background: var(--glass); border: 1px solid var(--glass-border); }
.product-form__tab { flex: 1; padding: 9px 10px; border-radius: 9px; border: 0; font-size: 13px; font-weight: 600; font-family: inherit; color: var(--text-secondary); background: none; cursor: pointer; }
.product-form__tab.is-on { color: #fff; background: var(--brand-dark); }
.product-form__preview strong { color: var(--brand-text); }
.product-form__link { color: var(--brand-text); text-decoration: underline; }
</style>
