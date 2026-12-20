import axios from 'axios'

// Base URL: use VITE_API_URL if set, otherwise relative '/api'
const baseURL =
  (typeof import.meta !== 'undefined' && import.meta?.env?.VITE_API_URL) || '/api'

const api = axios.create({
  baseURL,
  withCredentials: true,
})

// Automatically attach Bearer token header if present in localStorage
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('mockmate_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    if (typeof config.url === 'string') {
      const match = config.url.match(/^\/interviews\/([a-f0-9]{24})(?:\/|$)/i)
      const guestToken = match ? sessionStorage.getItem(`guest_token_${match[1]}`) : null
      if (guestToken) {
        config.headers['X-Guest-Token'] = guestToken
      }
    }
  }
  return config
})

// Pull a readable message string out of an axios error or generic error.
// Guarantees a safe string is always returned (never returns an object, preventing React error #31).
export function apiError(err, fallback = 'Something went wrong') {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data    if (typeof data === 'string' && data.trim()) return data.trim()    if (typeof data?.error === 'string' && data.error.trim()) return data.error.trim()    if (typeof data?.error?.message === 'string' && data.error.message.trim()) {
      return data.error.message.trim()
    }    if (typeof data?.message === 'string' && data.message.trim()) return data.message.trim()    if (err.response?.status === 404) {
      return 'API endpoint not found (404). Please ensure the backend server is running and VITE_API_URL is configured.'
    }
    if (err.response?.status === 502 || err.response?.status === 503) {
      return 'Backend service is temporarily unavailable. Please try again shortly.'
    }
    if (err.message && typeof err.message === 'string') return err.message
  }
  if (err instanceof Error && err.message) return err.message
  if (typeof err === 'string' && err.trim()) return err.trim()
  return fallback
}

export default api
