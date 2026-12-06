<template>
  <div class="admin-table-wrap">
    <table class="admin-table">
      <thead>
        <tr>
          <th
            v-for="column in columns"
            :key="column.key"
            :style="{ width: column.width, textAlign: column.align || 'start' }"
          >
            {{ column.label }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="loading">
          <td :colspan="columns.length" class="admin-table__state">
            <span class="admin-table__spinner" aria-hidden="true" />
            در حال بارگذاری...
          </td>
        </tr>
        <tr v-else-if="!rows.length">
          <td :colspan="columns.length" class="admin-table__state">
            <slot name="empty">{{ emptyText }}</slot>
          </td>
        </tr>
        <template v-else>
          <tr v-for="(row, index) in rows" :key="row.id ?? index">
            <td
              v-for="column in columns"
              :key="column.key"
              :data-label="column.label"
              :class="{ 'admin-table__cell--nolabel': !column.label, 'admin-table__cell--end': column.align === 'end' }"
              :style="{ textAlign: column.align || 'start' }"
            >
              <div class="admin-table__val">
                <slot :name="`cell-${column.key}`" :row="row" :value="row[column.key]" :index="index">
                  {{ row[column.key] }}
                </slot>
              </div>
            </td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</template>

<script setup>
defineProps({
  columns: { type: Array, required: true }, // [{ key, label, width?, align? }]
  rows: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  emptyText: { type: String, default: 'داده‌ای برای نمایش وجود ندارد' },
})
</script>

<style scoped>
.admin-table-wrap {
  overflow-x: auto;
}
.admin-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.admin-table thead th {
  font-size: 12px;
  font-weight: 700;
  color: var(--text-secondary);
  padding: 14px 16px;
  border-bottom: 1px solid var(--glass-border);
  white-space: nowrap;
}
.admin-table tbody td {
  padding: 14px 16px;
  border-bottom: 1px solid var(--glass-border);
  color: var(--text-primary);
}
.admin-table tbody tr:last-child td {
  border-bottom: none;
}
.admin-table tbody tr:hover td {
  background: var(--glass);
}
.admin-table__state {
  text-align: center;
  padding: 40px 16px;
  color: var(--text-secondary);
  font-size: 13px;
}
.admin-table__spinner {
  display: inline-block;
  width: 16px;
  height: 16px;
  margin-inline-end: 8px;
  vertical-align: middle;
  border-radius: 50%;
  border: 2px solid var(--text-secondary);
  border-inline-end-color: transparent;
  animation: admin-table-spin .6s linear infinite;
}
@keyframes admin-table-spin {
  to { transform: rotate(360deg); }
}

/* Phones: each row becomes a card, one "label  value" line per column, so nothing is hidden off-screen
   behind a sideways scroll (the action buttons used to sit out of view). */
@media (max-width: 720px) {
  .admin-table-wrap { overflow-x: visible; }
  .admin-table,
  .admin-table tbody,
  .admin-table tbody tr,
  .admin-table tbody td { display: block; width: 100%; }
  .admin-table thead { display: none; }
  .admin-table tbody tr { padding: 10px 14px; border-bottom: 1px solid var(--glass-border); }
  .admin-table tbody tr:last-child { border-bottom: none; }
  .admin-table tbody td {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    padding: 6px 0;
    border-bottom: none;
    text-align: end !important;
  }
  .admin-table tbody td::before {
    content: attr(data-label);
    flex: 0 0 auto;
    font-size: 12px;
    font-weight: 700;
    color: var(--text-secondary);
    text-align: start;
  }
  .admin-table tbody td.admin-table__cell--nolabel { justify-content: flex-start; }
  .admin-table tbody td.admin-table__cell--nolabel.admin-table__cell--end { justify-content: flex-end; }
  .admin-table tbody td.admin-table__cell--nolabel::before { content: none; }
  .admin-table tbody td.admin-table__state { display: block; text-align: center !important; padding: 32px 8px; }
  .admin-table tbody td.admin-table__state::before { content: none; }
  .admin-table__val { min-width: 0; overflow-wrap: anywhere; }
  .admin-table tbody tr:hover td { background: transparent; }
}
</style>
