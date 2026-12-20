import { createContext, useContext, useEffect, useState } from 'react'
import api from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [requireEmailVerification, setRequireEmailVerification] = useState(null)
  const [allowGuestInterviews, setAllowGuestInterviews] = useState(false)

  async function refreshVerificationSetting() {
    try {
      const { data } = await api.get('/auth/verification-settings')
      setRequireEmailVerification(data.requireEmailVerification === true)
      setAllowGuestInterviews(data.allowGuestInterviews === true)
      return data.requireEmailVerification === true
    } catch {
      return false
    }
  }

  useEffect(() => {
    Promise.all([
      api.get('/auth/me').catch((err) => err?.response || null),
      refreshVerificationSetting().catch(() => false),
    ])
      .then(([res]) => {
        if (res?.data?.user) {
          setUser(res.data.user)
        } else if (res?.status === 401 || res?.status === 403) {
          localStorage.removeItem('mockmate_token')
        }
      })
      .finally(() => setLoading(false))
  }, [])

  function establishSession(data) {
    if (data?.token) {
      localStorage.setItem('mockmate_token', data.token)
    }
    if (data?.user) {
      setUser(data.user)
    }
  }

  async function refreshUser() {
    try {
      const { data } = await api.get('/auth/me')
      if (data?.user) {
        setUser(data.user)
      }
      return data?.user || null
    } catch {
      return null
    }
  }

  async function login(email, password) {
    const { data } = await api.post('/auth/login', { email, password })
    establishSession(data)
    return data
  }

  async function register(name, email, password) {
    const { data } = await api.post('/auth/register', { name, email, password })
    return data
  }

  async function completeRegistration(registrationToken) {
    const { data } = await api.post('/auth/complete-registration', { registrationToken })
    establishSession(data)
    return data
  }

  async function logout() {
    try {
      await api.post('/auth/logout')
    } catch {}
    localStorage.removeItem('mockmate_token')
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        login,
        register,
        logout,
        establishSession,
        completeRegistration,
        refreshUser,
        requireEmailVerification,
        allowGuestInterviews,
        setAllowGuestInterviews,
        refreshVerificationSetting,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
