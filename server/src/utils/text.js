// Normalize line breaks and collapse extra spaces so identical prompts match cleanly
const normalizePrompt = (val) => (val ? String(val).replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').trim() : '')

// Escape special regex characters (e.g. +, ., *) before passing user text into new RegExp()
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

module.exports = { normalizePrompt, escapeRegex }
