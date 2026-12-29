import http from './http.service'

export const orderService = {
  adminList: (params) => http.get('/orders/admin', { params }),
  adminGet: (id) => http.get(`/orders/admin/${id}`),
  updatePaymentStatus: (id, payload) => http.patch(`/orders/admin/${id}/payment`, payload),
  adminReport: (params) => http.get('/orders/admin/report', { params }),
  setReceipt: (id, receiptUrl) => http.patch(`/orders/admin/${id}/receipt`, { receiptUrl }),
  updateStatus: (id, payload) => http.patch(`/orders/admin/${id}/status`, payload),
}
