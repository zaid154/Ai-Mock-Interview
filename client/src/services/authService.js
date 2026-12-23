import api from '../lib/api'

export const getVerificationSettings = () => api.get('/auth/verification-settings').then((r) => r.data)
export const getCurrentUser = () => api.get('/auth/me').then((r) => r.data)
export const loginUser = (email, password) => api.post('/auth/login', { email, password }).then((r) => r.data)
export const registerUser = (name, email, password) => api.post('/auth/register', { name, email, password }).then((r) => r.data)
export const completeRegistration = (registrationToken) => api.post('/auth/complete-registration', { registrationToken }).then((r) => r.data)
export const logoutUser = () => api.post('/auth/logout').catch(() => {})

export const verifyOtp = (email, otp) => api.post('/auth/verify-otp', { email, otp }).then((r) => r.data)
export const resendOtp = (email) => api.post('/auth/resend-otp', { email }).then((r) => r.data)

export const forgotPassword = (email) => api.post('/auth/forgot-password', { email }).then((r) => r.data)
export const resetPassword = (payload) => api.post('/auth/reset-password', payload).then((r) => r.data)

export const updateProfile = (name, bio) => api.patch('/auth/profile', { name, bio }).then((r) => r.data)
export const changePassword = (currentPassword, newPassword) => api.post('/auth/change-password', { currentPassword, newPassword }).then((r) => r.data)
