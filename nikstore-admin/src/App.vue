<template>
  <router-view />
  <AdminToasts />
</template>

<script setup>
import { useTheme } from './composables/useTheme'
import AdminToasts from './components/common/AdminToasts.vue'

// Touching the composable here (rather than only inside ThemeToggle) makes
// sure the data-theme attribute is applied on first paint regardless of
// which page mounts first.
useTheme()
</script>
