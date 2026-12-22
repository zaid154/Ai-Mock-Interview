const normalizePrompt = (val) => (val ? String(val).replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').trim() : '')

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

module.exports = { normalizePrompt, escapeRegex }
