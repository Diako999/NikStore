<template>
  <div class="tag-picker">
    <div v-if="modelValue.length" class="tag-picker__selected">
      <span v-for="t in modelValue" :key="t" class="tag-picker__chip tag-picker__chip--on">
        {{ t }}
        <button type="button" class="tag-picker__x" :aria-label="`حذف ${t}`" @click="emitToggle(t)">×</button>
      </span>
    </div>
    <p v-else class="tag-picker__hint">هنوز برچسبی انتخاب نشده است</p>

    <div class="tag-picker__add">
      <input
        v-model="query"
        class="tag-picker__input"
        type="text"
        maxlength="40"
        placeholder="جستجو یا ساخت برچسب جدید…"
        autocomplete="off"
        @keydown.enter.prevent="addTyped"
      >
      <button v-if="canCreate" type="button" class="tag-picker__create" :disabled="creating" @click="addTyped">
        + ساخت «{{ typed }}»
      </button>
    </div>

    <div v-if="suggestions.length" class="tag-picker__library" role="group" aria-label="برچسب‌های ذخیره‌شده">
      <button v-for="t in suggestions" :key="t" type="button" class="tag-picker__chip" @click="emitToggle(t)">
        {{ t }}
      </button>
    </div>
    <p v-else-if="!library.length && !loading" class="tag-picker__hint">
      هنوز برچسبی ذخیره نشده است — اولین برچسب را بالا بنویسید و ذخیره کنید.
    </p>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { tagService } from '../../services/tag.service'
import { normalizeTag, parseTagText, suggestTags, toggleTag } from '../../utils/tags'

// Selected tags (array of names). Tags are saved to the shared library the moment they are created,
// so the next product or post can simply pick them.
const modelValue = defineModel({ type: Array, default: () => [] })

const library = ref([])
const loading = ref(true)
const creating = ref(false)
const query = ref('')

const typed = computed(() => normalizeTag(query.value))
const suggestions = computed(() => suggestTags(library.value, modelValue.value, query.value))
const canCreate = computed(() => parseTagText(query.value).some((n) => !library.value.includes(n)))

function emitToggle(name) {
  modelValue.value = toggleTag(modelValue.value, name)
}

async function load() {
  try {
    const { data } = await tagService.list()
    library.value = (data || []).map((t) => t.name)
    // First use: bring in the tags that products / posts already carry, so nothing has to be retyped.
    if (!library.value.length) {
      await tagService.sync({ silent: true })
      const again = await tagService.list()
      library.value = (again.data || []).map((t) => t.name)
    }
  } catch {
    /* the global toast reports a failed load; the picker still works with typed tags */
  } finally {
    loading.value = false
  }
}

async function addTyped() {
  if (creating.value) return
  // "مد، پاییزه" typed in one go becomes two tags.
  const names = parseTagText(query.value)
  if (!names.length) return
  creating.value = true
  try {
    for (const name of names) {
      if (!library.value.includes(name)) {
        await tagService.create(name)
        library.value = [...library.value, name].sort((a, b) => a.localeCompare(b, 'fa'))
      }
      if (!modelValue.value.includes(name)) modelValue.value = [...modelValue.value, name]
    }
    query.value = ''
  } catch {
    /* the global toast shows the reason; keep the text so nothing is lost */
  } finally {
    creating.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.tag-picker { display: flex; flex-direction: column; gap: 10px; }
.tag-picker__selected, .tag-picker__library { display: flex; flex-wrap: wrap; gap: 6px; }
.tag-picker__hint { font-size: 12px; color: var(--text-secondary); }
.tag-picker__add { display: flex; flex-wrap: wrap; gap: 8px; }
.tag-picker__input {
  flex: 1; min-width: 140px; padding: 9px 12px; border-radius: 12px; font-size: 13px; font-family: inherit;
  color: var(--text-primary); background: var(--glass); border: 1px solid var(--glass-border);
}
.tag-picker__create {
  padding: 8px 12px; border-radius: 12px; font-size: 12.5px; font-weight: 600; font-family: inherit;
  color: #fff; background: var(--brand-dark); border: 0; cursor: pointer;
}
.tag-picker__create:disabled { opacity: .6; cursor: default; }
.tag-picker__chip {
  display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px; border-radius: 999px;
  font-size: 12px; font-family: inherit; color: var(--text-primary); background: var(--glass);
  border: 1px solid var(--glass-border); cursor: pointer;
}
.tag-picker__chip:hover { background: var(--glass-strong); }
.tag-picker__chip--on { cursor: default; color: #fff; background: var(--brand-dark); border-color: transparent; padding-inline-end: 5px; }
.tag-picker__x { width: 20px; height: 20px; border-radius: 50%; line-height: 1; font-size: 15px; color: #fff; background: rgba(0, 0, 0, .28); border: 0; cursor: pointer; }
</style>
