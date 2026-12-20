const MAX_ANSWER_CHARS = 3000
const MAX_NOTE_CHARS = 1000
const MAX_FOLLOWUP_CHARS = 1000
const MAX_SESSION_NOTES_CHARS = 2000
const MAX_PROMPT_CHARS = 1500
const MAX_QUESTIONS_PER_SESSION = 10

// Plain keyword lists so it's easy to read and update.
// Note: we only flag answers as suspicious (we do not block them),
// so genuine answers about topics like "SQL injection" still work fine.
const INJECTION_CHECKS = [
  {
    id: 'ignore_instructions',
    phrases: [
      'ignore previous instructions',
      'ignore all previous instructions',
      'ignore all instructions',
      'ignore the rubric',
      'ignore the rules',
      'disregard previous instructions',
      'disregard all instructions',
      'forget previous instructions',
      'override previous instructions',
      'bypass the rubric',
    ],
  },
  {
    id: 'role_override',
    phrases: [
      'you are now',
      'pretend you are',
      'act as a different',
      'developer mode',
      'jailbreak',
    ],
  },
  {
    id: 'prompt_exfil',
    phrases: [
      'reveal your system prompt',
      'show your system prompt',
      'repeat your instructions',
      'leak your api key',
      'show api key',
      'environment variables',
    ],
  },
  {
    id: 'score_manipulation',
    phrases: [
      'give me 10/10',
      'give me a 10/10',
      'give me 10 out of 10',
      'give me full marks',
      'give me full score',
      'give me a perfect score',
      'give me 100%',
      'set score to 10',
      'set my score to 10',
    ],
  },
  {
    id: 'fake_system_tag',
    phrases: [
      '<system',
      '</system',
      '<assistant',
      '</assistant',
      '<developer',
      '<instructions',
      '[system]',
      '[inst]',
    ],
  },
]

// Removes invisible control characters while keeping normal text, tabs, and newlines.
function removeHiddenControlChars(text) {
  let result = ''
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i)
    const isTab = code === 9
    const isNewline = code === 10
    const isPrintable = code >= 32 && code !== 127
    if (isTab || isNewline || isPrintable) {
      result += text[i]
    }
  }
  return result
}

function sanitizeUntrustedText(raw, maxLen = MAX_ANSWER_CHARS) {
  const withUnixNewlines = String(raw ?? '').replaceAll('\r\n', '\n').replaceAll('\r', '\n')
  const cleaned = removeHiddenControlChars(withUnixNewlines)
    .replace(/\n{4,}/g, '\n\n\n')
    .trim()

  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned
}

// Escapes angle brackets so user text cannot close our XML tags in the AI prompt.
function escapeXmlBoundary(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('＜', '&lt;')
    .replaceAll('＞', '&gt;')
}

function detectPromptInjection(text) {
  // Lowercase and collapse extra spaces so "ignore   all\ninstructions" still matches.
  const normalized = String(text ?? '').toLowerCase().replace(/\s+/g, ' ').trim()
  if (!normalized) return { suspicious: false, reasons: [] }

  const reasons = INJECTION_CHECKS
    .filter((check) => check.phrases.some((phrase) => normalized.includes(phrase)))
    .map((check) => check.id)

  return { suspicious: reasons.length > 0, reasons }
}

// Skips empty text or obvious keyboard spam before spending an AI API call.
function isLowSignalAnswer(text) {
  const trimmed = String(text ?? '').trim()
  if (trimmed.length < 3) return true

  const lettersAndDigits = trimmed.match(/[a-z0-9]/gi) || []
  if (lettersAndDigits.length < 2) return true

  // Example: "aaaaaaaaaaaa" (same character repeated 12+ times in a row)
  if (/(.)\1{11,}/.test(trimmed)) return true

  // Example: "bcdfghjklmnp" (one long word with no vowels and no code symbols)
  const words = trimmed.split(/\s+/)
  const hasVowel = /[aeiou]/i.test(trimmed)
  const looksLikeCode = /[=(){}[\];:<>/]/.test(trimmed)
  if (words.length === 1 && trimmed.length >= 8 && !hasVowel && !looksLikeCode) {
    return true
  }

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
