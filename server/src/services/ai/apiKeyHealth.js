const { getModel, getKeyPool, lastFailedAt } = require('./geminiClient')

async function testKey(item) {
  const start = Date.now()
  const base = { id: item.id, label: item.label, source: item.source, maskedKey: item.maskedKey }

  try {
    const res = await getModel(item.rawKey).generateContent('respond with OK')
    res.response.text()
    lastFailedAt.delete(item.rawKey)
    return { ...base, ok: true, latencyMs: Date.now() - start, status: 'healthy', message: 'Active and responding' }
  } catch (err) {
    lastFailedAt.set(item.rawKey, Date.now())
    const msg = err.message || String(err)
    const isQuota = /429|quota|resource_exhausted/i.test(msg)
    const isInvalid = /invalid api key|api_key_invalid|400|403/i.test(msg)
    return {
      ...base,
      ok: false,
      latencyMs: Date.now() - start,
      status: isQuota ? 'cooldown' : isInvalid ? 'invalid' : 'error',
      errorType: isQuota ? 'quota' : isInvalid ? 'invalid_key' : 'unknown',
      message: isQuota ? 'Quota / Rate limit reached (429)' : isInvalid ? 'Invalid API key' : msg.slice(0, 80),
    }
  }
}

const getKeyPoolStatus = async () => (await getKeyPool()).map(({ rawKey, ...pub }) => pub)
const testAllKeyPool = async () => Promise.all((await getKeyPool()).map(testKey))

async function testKeyById(id) {
  const target = (await getKeyPool()).find((k) => k.id === id)
  if (!target) throw new Error('API Key not found in pool')
  return testKey(target)
}

module.exports = { getKeyPoolStatus, testAllKeyPool, testKeyById }
