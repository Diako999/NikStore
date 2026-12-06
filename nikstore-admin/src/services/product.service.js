import http from './http.service'

export const productService = {
  // Several products by id (public endpoint, active products) — used to show names of saved targets
  byIds: (ids) => http.get('/products', { params: { ids: ids.slice(0, 50).join(','), limit: 50 } }),
  adminList: (params) => http.get('/products/admin', { params }),
  getById: (id) => http.get(`/products/admin/${id}`),
  create: (payload) => http.post('/products', payload),
  update: (id, payload) => http.patch(`/products/${id}`, payload),
  remove: (id) => http.delete(`/products/${id}`),
  // The discount that belongs to this one product (edited from the product form).
  getDiscount: (id, config) => http.get(`/products/admin/${id}/discount`, config),
  setDiscount: (id, body) => http.put(`/products/admin/${id}/discount`, body),
  removeDiscount: (id) => http.delete(`/products/admin/${id}/discount`),
  duplicate: (id, body = {}) => http.post(`/products/${id}/duplicate`, body),
  bulkDiscount: (payload) => http.patch('/products/bulk-discount', payload),
  addVariant: (id, payload) => http.post(`/products/${id}/variants`, payload),
  updateVariant: (id, variantId, payload) => http.patch(`/products/${id}/variants/${variantId}`, payload),
  removeVariant: (id, variantId) => http.delete(`/products/${id}/variants/${variantId}`),
  adjustStock: (id, variantId, delta) => http.patch(`/products/${id}/variants/${variantId}/stock`, { delta }),
}
