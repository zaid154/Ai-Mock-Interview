import api from '../lib/api'

export const listBookmarks = () => api.get('/bookmarks').then((r) => r.data)
export const toggleBookmark = (payload) => api.post('/bookmarks/toggle', payload).then((r) => r.data)
export const deleteBookmark = (id) => api.delete(`/bookmarks/${id}`).then((r) => r.data)
