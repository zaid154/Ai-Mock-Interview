function computeScoreMeta(questions = []) {
  if (!Array.isArray(questions) || !questions.length || questions.every((q) => q.score == null)) return null
  const totalScore = questions.reduce((sum, q) => sum + (Number(q.score) || 0), 0)
  const maxScore = questions.length * 10
  return {
    totalScore,
    maxScore,
    percentage: Math.max(0, Math.min(100, Math.round((totalScore / maxScore) * 100))),
  }
}

module.exports = { computeScoreMeta }
