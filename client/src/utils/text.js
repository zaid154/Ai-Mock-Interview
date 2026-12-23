export function formatGeneratedText(value) {
  return String(value ?? '')
    .replaceAll('\\r\\n', '\n')
    .replaceAll('\\n', '\n')
    .replaceAll('\\t', '\t')
}

export function normalizePrompt(value) {
  return value ? String(value).replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').trim() : ''
}
