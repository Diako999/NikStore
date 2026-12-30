import { defineStore } from 'pinia'
import { ref } from 'vue'
import { notificationService } from '~/services/notification.service'

// Just the unread counter — it drives the bell on the home page and the badge in the account menu.
// The list itself is loaded by pages/user/notifications.vue.
export const useNotificationStore = defineStore('notification', () => {
  const unread = ref(0)

  async function refresh() {
    try {
      const { data } = await notificationService.unreadCount()
      unread.value = Number(data?.count) || 0
    } catch {
      // offline / session just ended — keep the last number
    }
  }

  function reset() {
    unread.value = 0
  }

  function markedRead(n = 1) {
    unread.value = Math.max(0, unread.value - n)
  }

  return { unread, refresh, reset, markedRead }
})
