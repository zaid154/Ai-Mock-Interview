// Validates req.body against a Zod schema. On failure returns 400 with the first
// specific error message; on success replaces req.body with the parsed (typed) data.
function firstIssueMessage(issue) {
  if (!issue) return 'Invalid input'
  if (issue.code === 'invalid_union' && Array.isArray(issue.unionErrors)) {
    for (const unionErr of issue.unionErrors) {
      const nested = unionErr.issues?.[0]
      if (nested && nested.message && nested.message !== 'Invalid input' && !/^Expected (string|number|object)/.test(nested.message)) {
        return nested.message
      }
    }
  }
  return issue.message || 'Invalid input'
}

const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body)
  if (!result.success) {
    return res.status(400).json({ error: firstIssueMessage(result.error.issues[0]) })
  }
  req.body = result.data
  next()
}

module.exports = { validate }
