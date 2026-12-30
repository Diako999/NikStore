<template>
  <div class="notifs">
    <SectionHead title="اعلان‌ها" />

    <!-- Phone notifications: opt-in (browsers only allow asking from a tap) -->
    <section v-if="showPushCard" class="push">
      <span class="push__ico"><AppIcon name="bell" :size="20" :stroke-width="1.8" /></span>
      <div class="push__body">
        <template v-if="pushState === 'enabled'">
          <strong>اعلان روی گوشی فعال است</strong>
          <span>سفارش‌ها و تخفیف‌های جدید را همان لحظه در نوار اعلان گوشی می‌بینید.</span>
        </template>
        <template v-else-if="pushState === 'denied'">
          <strong>اعلان در مرورگر مسدود است</strong>
          <span>برای فعال‌سازی، اجازه‌ی اعلان این سایت را در تنظیمات مرورگر باز کنید.</span>
        </template>
        <template v-else>
          <strong>اعلان روی گوشی</strong>
          <span>تا سفارش‌ها و تخفیف‌های جدید را در نوار اعلان گوشی‌تان ببینید.</span>
        </template>
        <small v-if="pushError" class="push__error">{{ pushError }}</small>
      </div>
      <button v-if="pushState === 'idle'" type="button" class="btn" :disabled="pushBusy" @click="turnOn">
        {{ pushBusy ? '...' : 'فعال‌سازی' }}
      </button>
      <button v-else-if="pushState === 'enabled'" type="button" class="btn btn--ghost" :disabled="pushBusy" @click="turnOff">
        غیرفعال
      </button>
    </section>

    <p v-if="newCount > 0" class="notifs__new">{{ toPersianDigits(newCount) }} اعلان جدید</p>

    <div v-if="loading" class="notifs__list">
      <div v-for="i in 4" :key="i" class="notif-skel" />
    </div>

    <div v-else-if="loadError" class="notifs__empty">
      <p>{{ loadError }}</p>
      <button type="button" class="btn" @click="load(true)">تلاش مجدد</button>
    </div>

    <div v-else-if="!items.length" class="notifs__empty">
      <span class="notifs__empty-ico"><AppIcon name="bell" :size="26" :stroke-width="1.6" /></span>
      <p>هنوز اعلانی ندارید</p>
      <p class="notifs__empty-sub">تغییر وضعیت سفارش‌ها و تخفیف‌های ویژه اینجا نمایش داده می‌شود.</p>
    </div>

    <ul v-else class="notifs__list">
      <li v-for="n in items" :key="n._id">
        <component :is="target(n) ? NuxtLink : 'div'" :to="target(n) || undefined" class="notif" :class="{ 'notif--new': n._new }">
          <span class="notif__ico"><AppIcon :name="icon(n.type)" :size="17" :stroke-width="1.9" /></span>
          <span class="notif__body">
            <span class="notif__title">{{ n.title }}</span>
            <span class="notif__text">{{ n.body }}</span>
            <span class="notif__time">{{ formatTime(n.createdAt) }}</span>
          </span>
          <span v-if="n._new" class="notif__tag">جدید</span>
        </component>
      </li>
    </ul>

    <div v-if="page < totalPages" class="notifs__more">
      <button type="button" class="btn btn--ghost" :disabled="loadingMore" @click="loadMore">
        {{ loadingMore ? 'در حال دریافت...' : 'نمایش بیشتر' }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import AppIcon from '~/components/icons/AppIcon.vue'
import SectionHead from '~/components/ui/SectionHead.vue'
import { notificationService } from '~/services/notification.service'
import { useNotificationStore } from '~/stores/notification.store'
import { toPersianDigits } from '~/utils/format'
import { currentSubscription, disablePush, enablePush, pushSupported } from '~/utils/push'

definePageMeta({ layout: 'default', middleware: 'auth' })
useSeoMeta({ title: 'اعلان‌ها | نیک' })

const NuxtLink = resolveComponent('NuxtLink')
const store = useNotificationStore()

const items = ref([])
const page = ref(1)
const totalPages = ref(1)
const loading = ref(true)
const loadingMore = ref(false)
const loadError = ref('')
const newCount = computed(() => items.value.filter((n) => n._new).length)

const when = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' })
const formatTime = (v) => (v ? when.format(new Date(v)) : '')
const icon = (type) => ({ order_update: 'receipt', payment: 'card', promo: 'star' }[type] || 'bell')

// Order updates open the order; the rest are just read here.
function target(n) {
  return n.type === 'order_update' && n.data?.orderId ? `/user/orders/${n.data.orderId}` : null
}

async function load(reset = false) {
  if (reset) { page.value = 1; loading.value = true }
  loadError.value = ''
  try {
    const { data } = await notificationService.list({ page: page.value, limit: 20 })
    // `_new` remembers what was unread when the page opened, so it can be highlighted below
    // even though everything is marked as read right after.
    const list = (data?.notifications ?? []).map((n) => ({ ...n, _new: !n.isRead }))
    items.value = page.value === 1 ? list : [...items.value, ...list]
    totalPages.value = data?.totalPages ?? 1
    if ((data?.unreadCount ?? 0) > 0) markSeen()
  } catch {
    loadError.value = 'دریافت اعلان‌ها با خطا مواجه شد'
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

async function loadMore() {
  loadingMore.value = true
  page.value += 1
  await load()
}

// Once they have been shown they count as seen: the badge clears and they are never announced again.
async function markSeen() {
  try {
    await notificationService.markAllRead()
    store.reset()
  } catch {
    // stays unread; it will be retried the next time the page opens
  }
}

// ── Phone notifications ───────────────────────────────────────
const pushState = ref('hidden') // hidden | idle | enabled | denied
const pushBusy = ref(false)
const pushError = ref('')
const showPushCard = computed(() => pushState.value !== 'hidden')

async function detectPush() {
  if (!pushSupported()) return
  try {
    const { data } = await notificationService.pushPublicKey()
    if (!data?.publicKey) return // the shop has not set push up — nothing to offer
    if (Notification.permission === 'denied') pushState.value = 'denied'
    else pushState.value = (await currentSubscription()) && Notification.permission === 'granted' ? 'enabled' : 'idle'
  } catch {
    /* card stays hidden */
  }
}

async function turnOn() {
  pushBusy.value = true
  pushError.value = ''
  try {
    const result = await enablePush()
    if (result === 'enabled') pushState.value = 'enabled'
    else if (result === 'denied') pushState.value = 'denied'
    else pushError.value = 'اعلان روی این مرورگر در دسترس نیست'
  } catch {
    pushError.value = 'فعال‌سازی انجام نشد، دوباره تلاش کنید'
  } finally {
    pushBusy.value = false
  }
}

async function turnOff() {
  pushBusy.value = true
  pushError.value = ''
  try {
    await disablePush()
    pushState.value = 'idle'
  } catch {
    pushError.value = 'غیرفعال‌سازی انجام نشد'
  } finally {
    pushBusy.value = false
  }
}

onMounted(() => {
  load(true)
  detectPush()
})
</script>

<style scoped>
.notifs { padding: 20px 0 12px; }
.push {
  display: flex; align-items: center; gap: 12px; margin: 0 18px 14px; padding: 13px 14px; border-radius: 16px;
  background: var(--glass); border: 1px solid var(--glass-border);
}
.push__ico {
  width: 38px; height: 38px; flex: none; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  color: var(--brand-light); background: var(--glass-strong);
}
.push__body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.push__body strong { font-size: 13px; color: var(--text-primary); }
.push__body span { font-size: 11.5px; line-height: 1.7; color: var(--text-secondary); }
.push__error { color: #D9534F; font-size: 11.5px; }
.btn {
  flex: none; padding: 8px 15px; border-radius: 12px; font-size: 12.5px; font-weight: 700; cursor: pointer;
  color: #fff; background: var(--brand-light); border: 1px solid transparent;
}
.btn--ghost { color: var(--text-primary); background: var(--glass); border-color: var(--glass-border); }
.btn:disabled { opacity: .6; cursor: not-allowed; }
.notifs__new { margin: 0 18px 10px; font-size: 12.5px; font-weight: 700; color: #D9534F; }
.notifs__list { list-style: none; margin: 0; padding: 0 18px; display: flex; flex-direction: column; gap: 10px; }
.notif {
  display: flex; align-items: flex-start; gap: 12px; padding: 13px 14px; border-radius: 16px;
  color: var(--text-primary); background: var(--glass); border: 1px solid var(--glass-border); text-decoration: none;
}
.notif--new { border-inline-start: 4px solid #D9534F; }
.notif__ico {
  width: 36px; height: 36px; flex: none; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  color: var(--brand-light); background: var(--glass-strong);
}
.notif__body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.notif__title { font-size: 13.5px; font-weight: 800; }
.notif__text { font-size: 12.5px; line-height: 1.8; color: var(--text-secondary); overflow-wrap: anywhere; }
.notif__time { font-size: 11px; color: var(--text-disabled); }
.notif__tag { flex: none; padding: 2px 8px; border-radius: 9px; font-size: 10.5px; font-weight: 800; color: #fff; background: #D9534F; }
.notif-skel { height: 82px; border-radius: 16px; background: var(--glass); animation: pulse 1.6s ease-in-out infinite; }
.notifs__empty {
  display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 48px 28px; text-align: center;
  color: var(--text-primary); font-size: 14px; font-weight: 700;
}
.notifs__empty-ico {
  width: 60px; height: 60px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  color: var(--text-secondary); background: var(--glass); border: 1px solid var(--glass-border);
}
.notifs__empty-sub { font-size: 12.5px; font-weight: 400; color: var(--text-secondary); line-height: 1.8; }
.notifs__more { display: flex; justify-content: center; padding: 16px 0 0; }
@keyframes pulse { 50% { opacity: .55; } }
</style>
