<template>
  <div class="tp">
    <!-- Specific products -->
    <div v-if="targetType === 'products'" class="tp__block">
      <label class="tp__label" for="tp-search">محصولاتی که تخفیف روی آن‌ها اعمال می‌شود</label>
      <input
        id="tp-search"
        v-model="query"
        class="tp__search"
        type="search"
        placeholder="نام محصول را جستجو کنید…"
        autocomplete="off"
        @input="onSearchInput"
      >
      <ul v-if="results.length" class="tp__results">
        <li v-for="p in results" :key="p._id">
          <button type="button" class="tp__result" :disabled="productIds.includes(p._id)" @click="addProduct(p)">
            {{ p.name }}
            <span v-if="productIds.includes(p._id)" class="tp__added">افزوده شد</span>
          </button>
        </li>
      </ul>
      <p v-else-if="query && !searching" class="tp__hint">محصولی با این نام پیدا نشد</p>
      <div v-if="productIds.length" class="tp__chips">
        <span v-for="id in productIds" :key="id" class="tp__chip">
          {{ names[id] || 'محصول' }}
          <button type="button" class="tp__chip-x" aria-label="حذف" @click="removeProduct(id)">×</button>
        </span>
      </div>
      <p v-else class="tp__hint">هنوز محصولی انتخاب نشده است</p>
    </div>

    <!-- Categories -->
    <div v-if="targetType === 'categories' || targetType === 'brand_category'" class="tp__block">
      <span class="tp__label">دسته‌بندی‌ها</span>
      <p v-if="!categories.length" class="tp__hint">دسته‌بندی‌ای ثبت نشده است</p>
      <div v-else class="tp__list" role="group" aria-label="دسته‌بندی‌ها">
        <label v-for="c in categories" :key="c._id" class="tp__check">
          <input v-model="categoryIds" type="checkbox" :value="c._id">
          <span :style="{ paddingInlineStart: `${c.depth * 14}px` }">{{ c.name }}</span>
        </label>
      </div>
    </div>

    <!-- Brands -->
    <div v-if="targetType === 'brands' || targetType === 'brand_category'" class="tp__block">
      <span class="tp__label">برندها</span>
      <p v-if="!brands.length" class="tp__hint">هنوز برندی ثبت نشده است — ابتدا از بخش «برندها» یک برند اضافه کنید</p>
      <div v-else class="tp__list" role="group" aria-label="برندها">
        <label v-for="b in brands" :key="b._id" class="tp__check">
          <input v-model="brandIds" type="checkbox" :value="b._id">
          <span>{{ b.name }}</span>
        </label>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { brandService } from '../../../services/brand.service'
import { categoryService } from '../../../services/category.service'
import { productService } from '../../../services/product.service'

defineProps({ targetType: { type: String, required: true } })

// Selected ids — the parent form owns them.
const productIds = defineModel('productIds', { type: Array, default: () => [] })
const categoryIds = defineModel('categoryIds', { type: Array, default: () => [] })
const brandIds = defineModel('brandIds', { type: Array, default: () => [] })

const categories = ref([])
const brands = ref([])
const names = reactive({}) // product id -> name, for the chips
const query = ref('')
const results = ref([])
const searching = ref(false)
let timer = null

const flatten = (nodes, depth = 0) =>
  (nodes || []).flatMap((n) => [{ _id: n._id, name: n.name, depth }, ...flatten(n.children, depth + 1)])

async function loadOptions() {
  try {
    const [{ data: tree }, { data: b }] = await Promise.all([categoryService.tree(), brandService.list()])
    categories.value = flatten(tree)
    brands.value = (b || []).filter((x) => x.isActive !== false)
  } catch {
    /* the global toast reports the failure */
  }
}

async function loadNames(ids) {
  const missing = ids.filter((id) => !names[id])
  if (!missing.length) return
  try {
    const { data } = await productService.byIds(missing)
    for (const p of data?.products || []) names[p._id] = p.name
  } catch {
    /* chips fall back to a generic label */
  }
}

function onSearchInput() {
  clearTimeout(timer)
  const q = query.value.trim()
  if (!q) { results.value = []; return }
  timer = setTimeout(async () => {
    searching.value = true
    try {
      const { data } = await productService.adminList({ search: q, limit: 8 })
      results.value = data?.products || []
    } catch {
      results.value = []
    } finally {
      searching.value = false
    }
  }, 300)
}

function addProduct(p) {
  names[p._id] = p.name
  if (!productIds.value.includes(p._id)) productIds.value = [...productIds.value, p._id]
}
function removeProduct(id) {
  productIds.value = productIds.value.filter((x) => x !== id)
}

watch(productIds, (ids) => loadNames(ids), { immediate: true })
onMounted(loadOptions)
onBeforeUnmount(() => clearTimeout(timer))
</script>

<style scoped>
.tp { display: flex; flex-direction: column; gap: 14px; }
.tp__block { display: flex; flex-direction: column; gap: 8px; }
.tp__label { font-size: 12.5px; font-weight: 600; color: var(--text-secondary); }
.tp__hint { font-size: 12px; color: var(--text-secondary); }
.tp__search {
  padding: 10px 12px; border-radius: 12px; font-size: 13px; font-family: inherit;
  color: var(--text-primary); background: var(--glass); border: 1px solid var(--glass-border);
}
.tp__results { list-style: none; margin: 0; padding: 4px; max-height: 180px; overflow-y: auto; border-radius: 12px; background: var(--glass); border: 1px solid var(--glass-border); }
.tp__result { width: 100%; text-align: start; padding: 8px 10px; border-radius: 8px; font-size: 13px; color: var(--text-primary); background: none; border: 0; cursor: pointer; display: flex; justify-content: space-between; gap: 8px; }
.tp__result:hover:not(:disabled) { background: var(--glass-strong); }
.tp__result:disabled { opacity: .55; cursor: default; }
.tp__added { font-size: 11px; color: var(--text-secondary); }
.tp__chips { display: flex; flex-wrap: wrap; gap: 6px; }
.tp__chip { display: inline-flex; align-items: center; gap: 6px; padding: 5px 6px 5px 10px; border-radius: 999px; font-size: 12px; color: var(--text-primary); background: var(--glass-strong); border: 1px solid var(--glass-border); }
.tp__chip-x { width: 20px; height: 20px; border-radius: 50%; line-height: 1; font-size: 15px; color: var(--text-secondary); background: none; border: 0; cursor: pointer; }
.tp__list { display: flex; flex-direction: column; gap: 2px; max-height: 190px; overflow-y: auto; padding: 6px; border-radius: 12px; background: var(--glass); border: 1px solid var(--glass-border); }
.tp__check { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 8px; font-size: 13px; color: var(--text-primary); cursor: pointer; }
.tp__check:hover { background: var(--glass-strong); }
.tp__check input { width: 16px; height: 16px; accent-color: var(--brand, #3D8B52); }
</style>
