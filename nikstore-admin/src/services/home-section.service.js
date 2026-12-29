import http from './http.service'

// The blocks of the storefront landing page (order, visibility, product sections).
export const homeSectionService = {
  adminList: () => http.get('/home-sections/admin/all'),
  create: (payload) => http.post('/home-sections', payload),
  update: (id, payload) => http.patch(`/home-sections/${id}`, payload),
  reorder: (ids) => http.patch('/home-sections/reorder', { ids }),
  remove: (id) => http.delete(`/home-sections/${id}`),
}
