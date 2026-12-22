const jwt = require('jsonwebtoken')

const isProd = () =>
  process.env.NODE_ENV === 'production' ||
  process.env.RENDER === 'true' ||
  Boolean(process.env.RENDER_SERVICE_ID)

const secret = () => {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET
  if (isProd()) throw new Error('JWT_SECRET environment variable is required in production')
  return 'local-dev-only-jwt-secret'
}

const signToken = (userId, tokenVersion = 0) =>
  jwt.sign({ sub: userId, tv: tokenVersion }, secret(), { expiresIn: process.env.JWT_EXPIRES_IN || '7d' })

const verifyToken = (token) => jwt.verify(token, secret())

const signRegistrationToken = (userId) =>
  jwt.sign({ sub: userId, purpose: 'complete-registration' }, secret(), { expiresIn: '30m' })

function verifyRegistrationToken(token) {
  const payload = jwt.verify(token, secret())
  if (payload.purpose !== 'complete-registration') throw new Error('Invalid registration token')
  return payload
}

module.exports = { signToken, verifyToken, signRegistrationToken, verifyRegistrationToken }
