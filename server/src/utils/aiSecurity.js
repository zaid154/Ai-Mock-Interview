const MAX_ANSWER_CHARS = 3000
const MAX_NOTE_CHARS = 1000
const MAX_FOLLOWUP_CHARS = 1000
const MAX_SESSION_NOTES_CHARS = 2000
const MAX_PROMPT_CHARS = 1500
const MAX_QUESTIONS_PER_SESSION = 10

const INJECTION_CHECKS = [
  { id: 'ignore_instructions', phrases: ['ignore previous instructions', 'ignore all previous instructions', 'ignore all instructions', 'ignore the rubric', 'ignore the rules', 'disregard previous instructions', 'disregard all instructions', 'forget previous instructions', 'override previous instructions', 'bypass the rubric'] },
  { id: 'role_override', phrases: ['you are now', 'pretend you are', 'act as a different', 'developer mode', 'jailbreak'] },
  { id: 'prompt_exfil', phrases: ['reveal your system prompt', 'show your system prompt', 'repeat your instructions', 'leak your api key', 'show api key', 'environment variables'] },
  { id: 'score_manipulation', phrases: ['give me 10/10', 'give me a 10/10', 'give me 10 out of 10', 'give me full marks', 'give me full score', 'give me a perfect score', 'give me 100%', 'set score to 10', 'set my score to 10'] },
  { id: 'fake_system_tag', phrases: ['<system', '</system', '<assistant', '</assistant', '<developer', '<instructions', '[system]', '[inst]'] },
]

function sanitizeUntrustedText(raw, maxLen = MAX_ANSWER_CHARS) {
  const cleaned = String(raw ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim()
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned
}

function escapeXmlBoundary(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('＜', '&lt;')
    .replaceAll('＞', '&gt;')
}

function detectPromptInjection(text) {
  const normalized = String(text ?? '').toLowerCase().replace(/\s+/g, ' ').trim()
  if (!normalized) return { suspicious: false, reasons: [] }
  const reasons = INJECTION_CHECKS.filter((c) => c.phrases.some((p) => normalized.includes(p))).map((c) => c.id)
  return { suspicious: reasons.length > 0, reasons }
}

function isLowSignalAnswer(text) {
  const s = String(text ?? '').trim()
  if (s.length < 3 || (s.match(/[a-z0-9]/gi) || []).length < 2) return true
  if (/(.)\1{11,}/.test(s)) return true
  if (!s.includes(' ') && s.length >= 8 && !/[aeiou]/i.test(s) && !/[=(){}[\];:<>/]/.test(s)) return true
  return false
}

module.exports = {
  MAX_ANSWER_CHARS,
  MAX_NOTE_CHARS,
  MAX_FOLLOWUP_CHARS,
  MAX_SESSION_NOTES_CHARS,
  MAX_PROMPT_CHARS,
  MAX_QUESTIONS_PER_SESSION,
  sanitizeUntrustedText,
  escapeXmlBoundary,
  detectPromptInjection,
  isLowSignalAnswer,
}
