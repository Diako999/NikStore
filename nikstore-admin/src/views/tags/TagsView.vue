<template>
  <div class="tags">
    <div class="tags__head">
      <h1 class="tags__title">برچسب‌ها</h1>
      <AdminButton variant="secondary" :loading="syncing" @click="syncExisting">وارد کردن برچسب‌های موجود</AdminButton>
    </div>

    <AdminCard title="برچسب‌های ذخیره‌شده">
      <p class="tags__hint">
        برچسب‌هایی که اینجا بسازید هنگام ثبت محصول یا مقاله با یک کلیک قابل انتخاب هستند.
        حذف یک برچسب از این فهرست، آن را از محصولات و مقاله‌های قبلی پاک نمی‌کند.
      </p>

      <form class="tags__add" @submit.prevent="add">
        <AdminInput v-model="newName" placeholder="نام برچسب جدید، مثلاً: پاییزه" :maxlength="40" />
        <AdminButton type="submit" :loading="adding">افزودن</AdminButton>
      </form>

      <p v-if="loading" class="tags__hint">در حال بارگذاری…</p>
      <div v-else-if="tags.length" class="tags__list">
        <span v-for="t in tags" :key="t._id" class="tags__chip">
          {{ t.name }}
          <button type="button" class="tags__x" :aria-label="`حذف ${t.name}`" @click="confirmDelete(t)">×</button>
        </span>
      </div>
      <p v-else class="tags__hint">هنوز برچسبی ذخیره نشده است.</p>
    </AdminCard>

    <AdminConfirm
      v-model="confirmOpen"
      title="حذف برچسب"
      :message="`برچسب «${toDelete?.name ?? ''}» از فهرست ذخیره‌شده حذف شود؟`"
      danger
      :loading="deleting"
      @confirm="handleDelete"
    />
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import AdminCard from '../../components/common/AdminCard.vue'
import AdminButton from '../../components/common/AdminButton.vue'
import AdminInput from '../../components/common/AdminInput.vue'
import AdminConfirm from '../../components/common/AdminConfirm.vue'
import { tagService } from '../../services/tag.service'
import { toast } from '../../composables/useToast'
import { formatNumber } from '../../utils/format'
import { normalizeTag } from '../../utils/tags'

const tags = ref([])
const loading = ref(true)
const newName = ref('')
const adding = ref(false)
const syncing = ref(false)
const confirmOpen = ref(false)
const deleting = ref(false)
const toDelete = ref(null)

async function load() {
  loading.value = true
  try {
    const { data } = await tagService.list()
    tags.value = data || []
  } catch {
    tags.value = []
  } finally {
    loading.value = false
  }
}

async function add() {
  const name = normalizeTag(newName.value)
  if (!name) return toast.error('نام برچسب را وارد کنید')
  adding.value = true
  try {
    await tagService.create(name)
    newName.value = ''
    toast.success('برچسب ذخیره شد')
    await load()
  } catch {
    /* global toast */
  } finally {
    adding.value = false
  }
}

async function syncExisting() {
  syncing.value = true
  try {
    const { data } = await tagService.sync()
    toast.success(data?.added ? `${formatNumber(data.added)} برچسب اضافه شد` : 'همه‌ی برچسب‌ها از قبل ذخیره شده‌اند')
    await load()
  } catch {
    /* global toast */
  } finally {
    syncing.value = false
  }
}

function confirmDelete(t) {
  toDelete.value = t
  confirmOpen.value = true
}

async function handleDelete() {
  if (!toDelete.value) return
  deleting.value = true
  try {
    await tagService.remove(toDelete.value._id)
    confirmOpen.value = false
    toast.success('برچسب حذف شد')
    await load()
  } catch {
    /* global toast */
  } finally {
    deleting.value = false
    toDelete.value = null
  }
}

onMounted(load)
</script>

<style scoped>
.tags { display: flex; flex-direction: column; gap: 20px; }
.tags__head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.tags__title { font-size: 20px; font-weight: 700; color: var(--text-primary); }
.tags__hint { font-size: 12.5px; line-height: 1.8; color: var(--text-secondary); margin-bottom: 12px; }
.tags__add { display: flex; gap: 10px; align-items: flex-start; margin-bottom: 16px; }
.tags__add > :first-child { flex: 1; }
.tags__list { display: flex; flex-wrap: wrap; gap: 8px; }
.tags__chip {
  display: inline-flex; align-items: center; gap: 8px; padding: 6px 8px 6px 14px; border-radius: 999px;
  font-size: 13px; color: var(--text-primary); background: var(--glass-strong); border: 1px solid var(--glass-border);
}
.tags__x { width: 22px; height: 22px; border-radius: 50%; line-height: 1; font-size: 16px; color: var(--text-secondary); background: none; border: 0; cursor: pointer; }
.tags__x:hover { color: var(--danger-text, #B42318); }
</style>
