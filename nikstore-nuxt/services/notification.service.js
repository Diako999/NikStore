import http from './http.service'

// The signed-in customer's notifications (order status changes, discounts, messages from the shop).
export const notificationService = {
  list: (params) => http.get('/notifications', { params }),
  unreadCount: () => http.get('/notifications/unread-count'),
  markRead: (id) => http.patch(`/notifications/${id}/read`),
  markAllRead: () => http.patch('/notifications/read-all'),
  // Phone / desktop push (Web Push)
  pushPublicKey: () => http.get('/notifications/push/public-key'),
  pushSubscribe: (subscription) => http.post('/notifications/push/subscribe', subscription),
  pushUnsubscribe: (endpoint) => http.post('/notifications/push/unsubscribe', { endpoint }),
}
