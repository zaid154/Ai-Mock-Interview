const crypto = require('crypto')
const { sendOtpEmail } = require('../services/emailService')

const OTP_TTL_MINUTES = 10
const OTP_RESEND_COOLDOWN_SECONDS = 60
const OTP_MAX_ATTEMPTS = 5

const isProd = () =>
  process.env.NODE_ENV === 'production' ||
  process.env.RENDER === 'true' ||
  Boolean(process.env.RENDER_SERVICE_ID)

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: isProd() ? 'none' : 'lax',
  secure: isProd(),
  maxAge: 7 * 24 * 60 * 60 * 1000,
})

const emailVerified = (u) => Boolean(u.isEmailVerified || u.isVerified)

const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  bio: u.bio || '',
  avatar: u.avatar || '',
  theme: u.theme || 'dark',
  isVerified: emailVerified(u),
  isEmailVerified: emailVerified(u),
  verifiedAt: u.verifiedAt || null,
  registrationCompleted: u.registrationCompleted !== false,
  hasResume: Boolean(u.resumeText || u.activeResume || u.resumeFileName),
  resumeFileName: u.resumeFileName || '',
})

const hashOtp = (code) => crypto.createHash('sha256').update(String(code).trim()).digest('hex')

function isOtpValid(user, code) {
  if (!user.otpHash || !user.otpExpires || user.otpExpires.getTime() <= Date.now()) return false
  const a = Buffer.from(user.otpHash, 'hex')
  const b = Buffer.from(hashOtp(code), 'hex')
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

function clearOtp(user) {
  user.otpCode = null
  user.otpHash = null
  user.otpExpires = null
  user.otpPurpose = null
  user.otpAttempts = 0
}

async function issueOtp(user, purpose) {
  if (user.otpLastSentAt && Date.now() - user.otpLastSentAt.getTime() < OTP_RESEND_COOLDOWN_SECONDS * 1000) {
    const err = new Error(`Please wait ${OTP_RESEND_COOLDOWN_SECONDS} seconds before requesting another OTP.`)
    err.status = 429
    throw err
  }

  const code = String(crypto.randomInt(100000, 1000000))
  user.otpCode = null
  user.otpHash = hashOtp(code)
  user.otpExpires = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000)
  user.otpPurpose = purpose
  user.otpLastSentAt = new Date()
  user.otpAttempts = 0
  await user.save()

  let emailDelivered = false
  try {
    await sendOtpEmail(user.email, code, purpose)
    emailDelivered = true
  } catch (err) {
    console.warn(`[OTP] Email failed (${err.message}).`)
  }
  return { code, emailDelivered }
}

module.exports = {
  isProd,
  cookieOptions,
  emailVerified,
  publicUser,
  clearOtp,
  issueOtp,
  isOtpValid,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_MAX_ATTEMPTS,
}
