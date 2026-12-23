import api from '../lib/api'

export function uploadResume(file) {
  const form = new FormData()
  form.append('resume', file)
  return api.post('/interviews/resume', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }).then((r) => r.data)
}

export const getActiveResume = () => api.get('/interviews/resume/active').then((r) => r.data)
export const removeActiveResume = () => api.delete('/interviews/resume/active').then((r) => r.data)
