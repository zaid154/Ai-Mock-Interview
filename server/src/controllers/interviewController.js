const crypto = require('crypto')
const Interview = require('../models/interviewModel')
const User = require('../models/userModel')
const Resume = require('../models/resumeModel')
const { getSetting } = require('../utils/settingsUtils')
const { generateQuestions, generateQuiz, evaluateInterview, extractResumeContext, getFastQuestions, generateFollowUpProbe } = require('../services/aiService')
const { MAX_ANSWER_CHARS, MAX_NOTE_CHARS, MAX_SESSION_NOTES_CHARS, sanitizeUntrustedText } = require('../utils/aiSecurity')

const GUEST_TTL_MS = 24 * 60 * 60 * 1000

async function guestModeEnabled() {
  const value = await getSetting('allowGuestInterviews', true)
  return value === true || value === 'true'
}

async function findAccessibleInterview(req, id) {
  if (req.userId) {
    return Interview.findOne({ _id: id, user: req.userId })
  }
  if (!(await guestModeEnabled())) return null
  const token = String(req.get('x-guest-token') || '').trim()
  if (!token) return null
  return Interview.findOne({ _id: id, isGuest: true, guestToken: token })
}

function computeScoreMeta(questions = []) {
  if (!Array.isArray(questions) || questions.length === 0) return null
  if (questions.every((q) => q.score === undefined || q.score === null)) return null
  const totalScore = questions.reduce((sum, q) => sum + (Number(q.score) || 0), 0)
  const maxScore = questions.length * 10
  const percentage = Math.max(0, Math.min(100, Math.round((totalScore / maxScore) * 100)))
  return { totalScore, maxScore, percentage }
}

function publicInterview(interview) {
  const obj = interview.toObject ? interview.toObject() : { ...interview }
  delete obj.guestToken
  if (obj.mode === 'quiz' && obj.status !== 'completed') {
    obj.questions = obj.questions.map((q) => ({ ...q, correctIndex: undefined }))
  } else if (Array.isArray(obj.questions)) {
    obj.questions = obj.questions.map((q) =>
      (!q.answer?.trim() && (q.score > 0 || !q.feedback))
        ? { ...q, score: 0, feedback: 'No response was submitted for this question.' }
        : q
    )
  }
  if (obj.status === 'completed') {
    const meta = computeScoreMeta(obj.questions)
    if (meta) {
      obj.totalScore = meta.totalScore
      obj.maxScore = meta.maxScore
      obj.overallScore = meta.percentage
    }
  }
  return obj
}

const syncUserResume = async (userId, resumeId, fileName, text) => {
  await Promise.all([
    resumeId
      ? Resume.updateMany({ user: userId, _id: { $ne: resumeId } }, { isActive: false })
      : Resume.updateMany({ user: userId }, { isActive: false }),
    resumeId
      ? Resume.findByIdAndUpdate(resumeId, { isActive: true }, { new: true })
      : Promise.resolve(),
    User.findByIdAndUpdate(
      userId,
      {
        activeResume: resumeId || null,
        resumeFileName: fileName || '',
        resumeText: text || '',
      },
      { new: true }
    ),
  ])
}

async function startInterview(req, res) {
  const isGuest = !req.userId
  if (isGuest && !(await guestModeEnabled())) {
    return res.status(403).json({ error: 'Guest interviews are disabled. Please sign in to continue.' })
  }

  const { role, difficulty, experience, mode = 'questions', category = 'General', timerMinutes = 0, questions: preGenerated } = req.body
  const count = isGuest ? Math.min(Number(req.body.count) || 5, 5) : (Number(req.body.count) || 5)
  const activeResume = isGuest ? null : await Resume.findOne({ user: req.userId, isActive: true })
  const resumeContext = isGuest ? (req.body.resumeContext || null) : (activeResume?.resumeContext || null)
  const hasResume = Boolean(resumeContext)
  if (!hasResume && !role) return res.status(400).json({ error: 'Tell us the role you want to practise for' })

  let questions = isGuest ? null : preGenerated
  if (!Array.isArray(questions) || !questions.length) {
    if (mode === 'quiz') {
      try {
        const quiz = await generateQuiz(role, difficulty, count, experience, resumeContext, category)
        questions = quiz.map((q) => ({ prompt: q.prompt, options: q.options, correctIndex: q.correctIndex, selectedIndex: null }))
      } catch (err) {
        return res.status(503).json({ error: 'Quiz mode needs a working Gemini API key. Add one in admin settings, or use Questions mode.' })
      }
    } else {
      try {
        const prompts = hasResume
          ? await generateQuestions(role, difficulty, count, experience, resumeContext, category)
          : await getFastQuestions(role, difficulty, count, category)
        questions = prompts.map((prompt) => ({ prompt }))
      } catch {
        const prompts = await getFastQuestions(role, difficulty, count, category)
        questions = prompts.map((prompt) => ({ prompt }))
      }
    }
  }

  const guestToken = isGuest ? crypto.randomBytes(16).toString('hex') : null
  const interview = await Interview.create({
    user: isGuest ? null : req.userId,
    isGuest,
    guestToken,
    expiresAt: isGuest ? new Date(Date.now() + GUEST_TTL_MS) : null,
    role: role || (hasResume ? 'Fullstack Developer' : 'Software Engineer'),
    category,
    experience,
    difficulty,
    mode,
    timerMinutes: Number(timerMinutes) || 0,
    usesResume: hasResume,
    status: 'in_progress',
    questions,
  })
  res.status(201).json({
    interview: publicInterview(interview),
    ...(guestToken ? { guestToken } : {}),
  })
}

function computeRubricAverages(interviews = []) {
  let techSum = 0
  let depthSum = 0
  let flowSum = 0
  let commSum = 0
  let count = 0

  for (const session of interviews) {
    if (session.status !== 'completed' || !Array.isArray(session.questions)) continue
    for (const q of session.questions) {
      if (!q.rubric || typeof q.rubric !== 'object') continue
      const tech = Number(q.rubric.technicalAccuracy) || 0
      const depth = Number(q.rubric.depthAndTradeoffs) || 0
      const flow = Number(q.rubric.structureAndFlow) || 0
      const comm = Number(q.rubric.communication) || 0
      if (tech + depth + flow + comm === 0) continue
      techSum += tech
      depthSum += depth
      flowSum += flow
      commSum += comm
      count += 1
    }
  }

  if (count === 0) return null

  return {
    sampleSize: count,
    technicalAccuracy: Math.min(100, Math.round((techSum / (count * 3)) * 100)),
    depthAndTradeoffs: Math.min(100, Math.round((depthSum / (count * 3)) * 100)),
    structureAndFlow: Math.min(100, Math.round((flowSum / (count * 2)) * 100)),
    communication: Math.min(100, Math.round((commSum / (count * 2)) * 100)),
  }
}

async function listInterviews(req, res) {
  const interviews = await Interview.find({ user: req.userId })
    .sort({ createdAt: -1 })
    .select('role category experience difficulty mode timerMinutes status overallScore createdAt questions notes')
    .lean()

  const rubricAverages = computeRubricAverages(interviews)

  res.json({
    rubricAverages,
    interviews: interviews.map(({ questions, ...item }) => {
      const meta = item.status === 'completed' ? computeScoreMeta(questions) : null
      return {
        ...item,
        questionCount: questions?.length || 0,
        ...(meta ? { overallScore: meta.percentage, totalScore: meta.totalScore, maxScore: meta.maxScore } : {}),
      }
    }),
  })
}

async function getInterview(req, res) {
  const interview = await findAccessibleInterview(req, req.params.id)
  if (!interview) return res.status(404).json({ error: 'Interview not found' })
  res.json({ interview: publicInterview(interview) })
}

async function submitInterview(req, res) {
  const interview = await findAccessibleInterview(req, req.params.id)
  if (!interview) return res.status(404).json({ error: 'Interview not found' })
  if (interview.status === 'completed') return res.status(400).json({ error: 'This interview has already been submitted' })

  const answers = Array.isArray(req.body.answers) ? req.body.answers : []

  if (interview.mode === 'quiz') {
    let correct = 0
    interview.questions.forEach((q, i) => {
      const raw = answers[i]
      const isObj = raw !== null && typeof raw === 'object'
      const value = isObj ? raw.answer : raw
      const n = Number(value)
      const picked =
        value !== '' && value !== null && value !== undefined && Number.isInteger(n) && n >= 0 && n < q.options.length
          ? n
          : null
      q.selectedIndex = picked
      if (isObj && typeof raw.notes === 'string') q.notes = sanitizeUntrustedText(raw.notes, MAX_NOTE_CHARS)
      const right = picked === q.correctIndex
      if (right) correct += 1
      q.score = right ? 10 : 0
      q.feedback = right ? 'Correct.' : `Incorrect - the right answer was option ${String.fromCharCode(65 + q.correctIndex)}.`
    })
    interview.overallScore = Math.round((correct / (interview.questions.length || 1)) * 100)
    interview.summary = `You scored ${correct} out of ${interview.questions.length} on this quiz.`
  } else {
    interview.questions.forEach((q, i) => {
      const raw = answers[i]
      const isObj = raw !== null && typeof raw === 'object'
      q.answer = sanitizeUntrustedText(isObj ? raw.answer : raw, MAX_ANSWER_CHARS)
      if (isObj && typeof raw.notes === 'string') {
        q.notes = sanitizeUntrustedText(raw.notes, MAX_NOTE_CHARS)
      }
      // Do not overwrite server-generated q.followUpPrompt from client submit payload.
    })
    const result = await evaluateInterview(interview.role, interview.questions.map((q) => ({ prompt: q.prompt, answer: q.answer })))
    interview.questions.forEach((q, i) => {
      const hasAnswer = Boolean(q.answer)
      const item = result.perQuestion?.[i] || {}
      q.score = hasAnswer ? (item.score ?? 0) : 0
      q.feedback = hasAnswer ? (item.feedback ?? '') : 'No response was submitted for this question.'
      q.rubric = item.rubric || { technicalAccuracy: 0, depthAndTradeoffs: 0, structureAndFlow: 0, communication: 0 }
      q.talkingPoints = item.talkingPoints || []
      q.modelAnswer = item.modelAnswer || ''
    })
    interview.overallScore = result.overallScore
    interview.summary = result.summary
  }

  interview.status = 'completed'
  await interview.save()
  res.json({ interview: publicInterview(interview) })
}

async function probeFollowUp(req, res) {
  const { questionIndex, answer, candidateAnswer } = req.body
  const interview = await findAccessibleInterview(req, req.params.id)
  const q = interview?.questions?.[questionIndex]
  if (!interview || !q) return res.status(404).json({ error: 'Interview or question not found' })

  const safeAnswer = sanitizeUntrustedText(candidateAnswer || answer || q.answer, MAX_ANSWER_CHARS)
  const followUp = await generateFollowUpProbe(interview.role, q.prompt, safeAnswer)
  q.followUpPrompt = followUp
  await interview.save()
  res.json({ ok: true, followUpPrompt: followUp })
}

async function updateNotes(req, res) {
  const { notes, questionIndex } = req.body
  const interview = await findAccessibleInterview(req, req.params.id)
  if (!interview) return res.status(404).json({ error: 'Interview not found' })

  if (typeof questionIndex === 'number' && interview.questions[questionIndex]) {
    interview.questions[questionIndex].notes = sanitizeUntrustedText(notes, MAX_NOTE_CHARS)
  } else {
    interview.notes = sanitizeUntrustedText(notes, MAX_SESSION_NOTES_CHARS)
  }

  await interview.save()
  res.json({ ok: true, interview: publicInterview(interview) })
}

async function deleteInterview(req, res) {
  const result = await Interview.deleteOne({ _id: req.params.id, user: req.userId })
  if (result.deletedCount === 0) return res.status(404).json({ error: 'Interview not found' })
  res.json({ ok: true })
}

async function uploadResume(req, res) {
  if (!req.userId && !(await guestModeEnabled())) {
    return res.status(403).json({ error: 'Guest interviews are disabled. Please sign in to continue.' })
  }
  if (!req.file) return res.status(400).json({ error: 'Please attach a PDF file' })

  const fileHash = crypto.createHash('sha256').update(req.file.buffer).digest('hex')
  const fileName = req.file.originalname || 'Resume.pdf'

  if (req.userId) {
    const existing = await Resume.findOne({ user: req.userId, fileHash })
    if (existing) {
      await syncUserResume(req.userId, existing._id, existing.fileName, existing.rawText)
      return res.json({ ok: true, cached: true, fileName: existing.fileName, resumeContext: existing.resumeContext, message: 'Resume already processed. Using saved resume context.' })
    }
  }

  let text = ''
  try {
    const { extractText, getDocumentProxy } = await import('unpdf')
    const pdf = await getDocumentProxy(new Uint8Array(req.file.buffer))
    const result = await extractText(pdf, { mergePages: true })
    text = String(result.text || '').trim()
  } catch {
    return res.status(400).json({ error: 'Could not read that PDF. Try another file.' })
  }
  if (!text) return res.status(400).json({ error: 'No readable text found in that PDF' })

  const resumeContext = await extractResumeContext(text)
  if (!req.userId) {
    return res.json({ ok: true, cached: false, fileName, resumeContext, message: 'Resume parsed for this guest session.' })
  }

  const newResume = await Resume.create({ user: req.userId, fileName, fileHash, rawText: text, resumeContext, isActive: true })
  await syncUserResume(req.userId, newResume._id, fileName, text)

  return res.status(201).json({ ok: true, cached: false, fileName, resumeContext, message: 'Resume parsed and structured context saved.' })
}

async function getActiveResume(req, res) {
  let resume = await Resume.findOne({ user: req.userId, isActive: true }).select('fileName createdAt resumeContext')

  // Resilient fallback: Check User activeResume or resumeFileName if not found by isActive
  if (!resume) {
    const user = await User.findById(req.userId).select('activeResume resumeFileName')
    if (user?.activeResume) {
      resume = await Resume.findById(user.activeResume).select('fileName createdAt resumeContext')
      if (resume) {
        resume.isActive = true
        await resume.save()
      }
    } else if (user?.resumeFileName) {
      resume = await Resume.findOne({ user: req.userId, fileName: user.resumeFileName }).sort({ createdAt: -1 })
      if (resume) {
        resume.isActive = true
        await resume.save()
      }
    }
  }

  if (!resume) {
    const latest = await Resume.findOne({ user: req.userId }).sort({ createdAt: -1 })
    if (latest) {
      latest.isActive = true
      await latest.save()
      await syncUserResume(req.userId, latest._id, latest.fileName, latest.rawText)
      resume = latest
    }
  }

  if (!resume) return res.json({ active: false, fileName: '', resumeContext: null })
  return res.json({
    active: true,
    fileName: resume.fileName,
    uploadedAt: resume.createdAt,
    hasContext: Boolean(resume.resumeContext?.skills?.length || resume.resumeContext?.projects?.length),
  })
}

async function removeActiveResume(req, res) {
  await syncUserResume(req.userId, null, '', '')
  res.json({ ok: true })
}

module.exports = {
  startInterview,
  listInterviews,
  getInterview,
  submitInterview,
  updateNotes,
  deleteInterview,
  uploadResume,
  getActiveResume,
  removeActiveResume,
  probeFollowUp,
}
