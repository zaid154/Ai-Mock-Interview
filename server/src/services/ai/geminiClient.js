const { GoogleGenerativeAI } = require('@google/generative-ai')
const Setting = require('../../models/settingModel')

const COOLDOWN_MS = 60_000
const lastFailedAt = new Map()
let keyCursor = 0

function getModel(key, systemInstruction) {
  return new GoogleGenerativeAI(key).getGenerativeModel({
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    ...(systemInstruction ? { systemInstruction } : {}),
  })
}

const maskKey = (k) => (k?.length > 10 ? `${k.slice(0, 6)}--------${k.slice(-4)}` : '--------')

// Load Gemini API keys from .env and MongoDB settings, deduplicated
async function getKeyPool() {
  const pool = []
  const seen = new Set()

  const add = (raw, id, source, label, dbIndex) => {
    const key = (raw || '').trim()
    if (!key || seen.has(key)) return
    seen.add(key)
    pool.push({ id, rawKey: key, source, label, dbIndex, maskedKey: maskKey(key) })
  }

  add(process.env.GEMINI_API_KEY, 'env_primary', 'env', '.env Primary Key')
  ;(process.env.GEMINI_API_KEYS || '').split(',').forEach((k, i) => add(k, `env_${i + 1}`, 'env', `.env Key #${i + 1}`))

  try {
    const doc = await Setting.findOne({ key: 'gemini_api_keys' }).lean()
    if (Array.isArray(doc?.value)) {
      doc.value.forEach((item, i) => {
        const raw = typeof item === 'object' ? item?.key : item
        const label = item?.label || `Custom DB Key #${i + 1}`
        add(raw, `db_${i}`, 'db', label, i)
      })
    }
  } catch {
    // If DB is unavailable, env keys still work
  }

  const now = Date.now()
  return pool.map((item) => {
    const failedAt = lastFailedAt.get(item.rawKey)
    const cooling = Boolean(failedAt && now - failedAt < COOLDOWN_MS)
    return {
      ...item,
      status: cooling ? 'cooldown' : 'ready',
      cooldownRemainingSec: cooling ? Math.ceil((COOLDOWN_MS - (now - failedAt)) / 1000) : 0,
    }
  })
}

// Send a prompt to Gemini and parse JSON response, rotating keys on failure
async function generateJson(prompt, timeoutMs = 7000, systemInstruction = '') {
  const keys = (await getKeyPool()).map((k) => k.rawKey)
  if (!keys.length) throw new Error('no-keys')

  const now = Date.now()
  const ready = keys.filter((k) => !lastFailedAt.has(k) || now - lastFailedAt.get(k) > COOLDOWN_MS)
  const cooling = keys.filter((k) => !ready.includes(k))

  // Rotate starting key across ready keys; keep cooling keys as last resort
  const start = ready.length ? keyCursor++ % ready.length : 0
  const ordered = ready.length ? [...ready.slice(start), ...ready.slice(0, start), ...cooling] : cooling

  let lastErr
  for (const key of ordered) {
    try {
      const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error(`Timeout (${timeoutMs}ms)`)), timeoutMs))
      const res = await Promise.race([
        getModel(key, systemInstruction).generateContent({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
        timeout,
      ])
      lastFailedAt.delete(key)
      return JSON.parse(res.response.text())
    } catch (err) {
      lastFailedAt.set(key, Date.now())
      lastErr = err
    }
  }
  throw lastErr || new Error('all-keys-failed')
}

module.exports = { getModel, getKeyPool, generateJson, lastFailedAt }
