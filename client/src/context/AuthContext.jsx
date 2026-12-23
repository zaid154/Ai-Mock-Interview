import { createContext, useContext, useEffect, useState } from 'react'
import {
  getVerificationSettings,
  getCurrentUser,
  loginUser,
  registerUser,
  completeRegistration as completeRegApi,
  logoutUser,
} from '../services/authService'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [requireEmailVerification, setRequireEmailVerification] = useState(null)
  const [allowGuestInterviews, setAllowGuestInterviews] = useState(false)

  async function refreshVerificationSetting() {
    try {
      const data = await getVerificationSettings()
      const reqVerify = data.requireEmailVerification === true
      setRequireEmailVerification(reqVerify)
      setAllowGuestInterviews(data.allowGuestInterviews === true)
      return reqVerify
    } catch {
      return false
    }
  }

  function establishSession(data) {
    if (data?.token) localStorage.setItem('mockmate_token', data.token)
    if (data?.user) setUser(data.user)
  }

  async function refreshUser() {
    try {
      const data = await getCurrentUser()
      if (data?.user) setUser(data.user)
      return data?.user || null
    } catch (err) {
      if (err?.response?.status === 401 || err?.response?.status === 403) {
        localStorage.removeItem('mockmate_token')
      }
      return null
    }
  }

  useEffect(() => {
    Promise.all([refreshUser(), refreshVerificationSetting()]).finally(() => setLoading(false))
  }, [])

  async function login(email, password) {
    const data = await loginUser(email, password)
    establishSession(data)
    return data
  }

  async function register(name, email, password) {
    return registerUser(name, email, password)
  }

  async function completeRegistration(registrationToken) {
    const data = await completeRegApi(registrationToken)
    establishSession(data)
    return data
  }

  async function logout() {
    await logoutUser()
    localStorage.removeItem('mockmate_token')
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user, setUser, loading,
        login, register, logout,
        establishSession, completeRegistration, refreshUser,
        requireEmailVerification, allowGuestInterviews, setAllowGuestInterviews, refreshVerificationSetting,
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
