const crypto = require('crypto')
const Resume = require('../models/resumeModel')
const User = require('../models/userModel')
const { getSetting } = require('../utils/settings')
const { extractResumeContext } = require('../services/ai/resumeParser')

async function guestModeEnabled() {
  const val = await getSetting('allowGuestInterviews', true)
  return val === true || val === 'true'
}

// Keep User.activeResume and Resume.isActive in sync
async function syncUserResume(userId, resumeId, fileName, text) {
  await Promise.all([
    Resume.updateMany({ user: userId, ...(resumeId ? { _id: { $ne: resumeId } } : {}) }, { isActive: false }),
    resumeId ? Resume.findByIdAndUpdate(resumeId, { isActive: true }) : Promise.resolve(),
    User.findByIdAndUpdate(userId, { activeResume: resumeId || null, resumeFileName: fileName || '', resumeText: text || '' }),
  ])
}

// Upload PDF, extract text, parse via AI, and save to Resume + User
async function uploadResume(req, res) {
  if (!req.userId && !(await guestModeEnabled())) {
    return res.status(403).json({ error: 'Guest interviews are disabled. Please sign in to continue.' })
  }
  if (!req.file) return res.status(400).json({ error: 'Please attach a PDF file' })

  const fileHash = crypto.createHash('sha256').update(req.file.buffer).digest('hex')
  const fileName = req.file.originalname || 'Resume.pdf'

  // Return cached resume if the same file was already parsed for this user
  if (req.userId) {
    const existing = await Resume.findOne({ user: req.userId, fileHash })
    if (existing) {
      await syncUserResume(req.userId, existing._id, existing.fileName, existing.rawText)
      return res.json({
        ok: true,
        cached: true,
        fileName: existing.fileName,
        resumeContext: existing.resumeContext,
        message: 'Resume already processed. Using saved resume context.',
      })
    }
  }

  let text = ''
  try {
    const { extractText, getDocumentProxy } = await import('unpdf')
    const pdf = await getDocumentProxy(new Uint8Array(req.file.buffer))
    text = String((await extractText(pdf, { mergePages: true })).text || '').trim()
  } catch {
    return res.status(400).json({ error: 'Could not read that PDF. Try another file.' })
  }
  if (!text) return res.status(400).json({ error: 'No readable text found in that PDF' })

  const resumeContext = await extractResumeContext(text)
  if (!req.userId) {
    return res.json({ ok: true, cached: false, fileName, resumeContext, message: 'Resume parsed for this guest session.' })
  }

  const doc = await Resume.create({ user: req.userId, fileName, fileHash, rawText: text, resumeContext, isActive: true })
  await syncUserResume(req.userId, doc._id, fileName, text)
  return res.status(201).json({ ok: true, cached: false, fileName, resumeContext, message: 'Resume parsed and structured context saved.' })
}

async function getActiveResume(req, res) {
  let resume = await Resume.findOne({ user: req.userId, isActive: true }).select('fileName createdAt resumeContext')
  if (!resume) {
    resume = await Resume.findOne({ user: req.userId }).sort({ createdAt: -1 }).select('fileName createdAt resumeContext rawText')
    if (resume) await syncUserResume(req.userId, resume._id, resume.fileName, resume.rawText)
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

module.exports = { uploadResume, getActiveResume, removeActiveResume }
