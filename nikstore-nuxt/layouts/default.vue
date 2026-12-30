<template>
  <div class="page">
    <AnnouncementBar :pinned="route.path === '/'" />
    <slot />
    <AppFooter />
    <ScrollTopButton />
    <ClientOnly><SitePopup /></ClientOnly>
    <BottomNav :cart-count="cartStore.totalCount" />
  </div>
</template>

<script setup>
import BottomNav from '~/components/ui/BottomNav.vue'
import ScrollTopButton from '~/components/ui/ScrollTopButton.vue'
import AppFooter from '~/components/ui/AppFooter.vue'
import SitePopup from '~/components/ui/SitePopup.vue'
import AnnouncementBar from '~/components/ui/AnnouncementBar.vue'
import { useCartStore } from '~/stores/cart.store'

const cartStore = useCartStore()
const route = useRoute()
</script>

<style scoped>
.page {
  max-width: 480px;
  margin-inline: auto;
  padding-bottom: 106px;
}
</style>
