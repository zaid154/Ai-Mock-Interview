import axios from 'axios'

const api = axios.create({
  baseURL: import.meta?.env?.VITE_API_URL || '/api',
  withCredentials: true,
})

api.interceptors.request.use((config) => {
  if (typeof window === 'undefined') return config

  const token = localStorage.getItem('mockmate_token')
  if (token) config.headers.Authorization = `Bearer ${token}`

  const match = typeof config.url === 'string' && config.url.match(/^\/interviews\/([a-f0-9]{24})(?:\/|$)/i)
  const guestToken = match && sessionStorage.getItem(`guest_token_${match[1]}`)
  if (guestToken) config.headers['X-Guest-Token'] = guestToken

  return config
})

export function apiError(err, fallback = 'Something went wrong') {
  const data = err?.response?.data
  const msg =
    (typeof data === 'string' && data) ||
    (typeof data?.error === 'string' && data.error) ||
    data?.error?.message ||
    data?.message

  if (typeof msg === 'string' && msg.trim()) return msg.trim()
  if (err?.response?.status === 404) return 'API endpoint not found (404).'
  if (err?.response?.status === 502 || err?.response?.status === 503) return 'Server temporarily unavailable.'
  return err?.message || fallback
}

export default api
