<template>
  <div class="admin-tabs" role="tablist" :aria-label="label">
    <button
      v-for="tab in tabs"
      :key="tab.key"
      type="button"
      role="tab"
      class="admin-tabs__tab"
      :class="{ 'is-on': modelValue === tab.key }"
      :aria-selected="modelValue === tab.key"
      @click="$emit('update:modelValue', tab.key)"
    >
      {{ tab.label }}
      <span v-if="tab.alert" class="admin-tabs__alert" title="این بخش نیاز به بررسی دارد" />
    </button>
  </div>
</template>

<script setup>
// Tab bar for long forms. It only switches `modelValue`; the form decides what each tab shows
// (use v-show so every field stays mounted and one save still sends the whole form).
defineProps({
  modelValue: { type: String, required: true },
  tabs: { type: Array, required: true }, // [{ key, label, alert? }]
  label: { type: String, default: 'بخش‌های فرم' },
})
defineEmits(['update:modelValue'])
</script>

<style scoped>
.admin-tabs {
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: 14px;
  background: var(--glass);
  border: 1px solid var(--glass-border);
  overflow-x: auto;
  scrollbar-width: none;
}
.admin-tabs::-webkit-scrollbar { display: none; }
.admin-tabs__tab {
  position: relative;
  flex: 1 0 auto;
  padding: 9px 16px;
  border: 0;
  border-radius: 10px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  color: var(--text-secondary);
  background: none;
  cursor: pointer;
  transition: background-color .15s, color .15s;
}
.admin-tabs__tab:hover { color: var(--text-primary); }
.admin-tabs__tab.is-on { color: #fff; background: var(--brand-dark); }
.admin-tabs__tab:focus-visible { outline: 2px solid var(--brand-light); outline-offset: 1px; }
.admin-tabs__alert {
  position: absolute;
  top: 6px;
  inset-inline-end: 6px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #D9534F;
}
</style>
