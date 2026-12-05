import http from './http.service'

export const tagService = {
  list: () => http.get('/tags'),
  create: (name) => http.post('/tags', { name }),
  remove: (id) => http.delete(`/tags/${id}`),
  // Adds every tag already used on products / blog posts to the saved library.
  sync: (config) => http.post('/tags/sync', undefined, config),
}
