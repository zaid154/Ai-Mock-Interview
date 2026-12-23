import api from '../lib/api'

// Users
export const listUsers = (params) => api.get('/admin/users', { params }).then((r) => r.data)
export const getUserDetails = (id) => api.get(`/admin/users/${id}`).then((r) => r.data)
export const setUserVerified = (id, isVerified) => api.patch(`/admin/users/${id}/verify`, { isVerified }).then((r) => r.data)
export const setUserBlocked = (id, isBlocked, reason) => api.patch(`/admin/users/${id}/block`, { isBlocked, reason }).then((r) => r.data)
export const forceSignOutUser = (id) => api.post(`/admin/users/${id}/sign-out`).then((r) => r.data)
export const setUserRole = (id, role) => api.patch(`/admin/users/${id}/role`, { role }).then((r) => r.data)
export const deleteUser = (id) => api.delete(`/admin/users/${id}`).then((r) => r.data)

// Question Bank
export const listQuestions = (params) => api.get('/admin/questions', { params }).then((r) => r.data)
export const createQuestion = (payload) => api.post('/admin/questions', payload).then((r) => r.data)
export const deleteQuestion = (id) => api.delete(`/admin/questions/${id}`).then((r) => r.data)

// Settings, API Keys & Email
export const getAdminOverview = () => api.get('/admin/overview').then((r) => r.data)
export const getAdminSettings = () => api.get('/admin/settings').then((r) => r.data)
export const updateAdminSettings = (patch) => api.patch('/admin/settings', patch).then((r) => r.data)
export const addApiKey = (label, key) => api.post('/admin/api-keys', { label, key }).then((r) => r.data)
export const deleteApiKey = (dbIndex) => api.delete(`/admin/api-keys/${dbIndex}`).then((r) => r.data)
export const testApiKeys = (id) => api.post('/admin/api-keys/test', id ? { id } : {}).then((r) => r.data)
export const sendTestEmail = (email) => api.post('/admin/email/test', { email }).then((r) => r.data)
