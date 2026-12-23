import api from '../lib/api'

export const startInterview = (payload) => api.post('/interviews', payload).then((r) => r.data)
export const listInterviews = () => api.get('/interviews').then((r) => r.data)
export const getInterview = (id) => api.get(`/interviews/${id}`).then((r) => r.data)
export const submitInterview = (id, answers) => api.post(`/interviews/${id}/submit`, { answers }).then((r) => r.data)
export const probeFollowUp = (id, payload) => api.post(`/interviews/${id}/probe`, payload).then((r) => r.data)
export const saveInterviewNotes = (id, notes) => api.patch(`/interviews/${id}/notes`, { notes }).then((r) => r.data)
export const deleteInterview = (id) => api.delete(`/interviews/${id}`).then((r) => r.data)
