const { Router } = require('express')
const multer = require('multer')
const rateLimit = require('express-rate-limit')
const { z } = require('zod')
const { validate } = require('../middleware/validateMiddleware')
const { requireAuth, optionalAuth } = require('../middleware/authMiddleware')
const { wrap } = require('../utils/asyncHandler')
const {
  MAX_ANSWER_CHARS,
  MAX_NOTE_CHARS,
  MAX_FOLLOWUP_CHARS,
  MAX_SESSION_NOTES_CHARS,
  MAX_QUESTIONS_PER_SESSION,
} = require('../utils/aiSecurity')
const interview = require('../controllers/interviewController')
const resume = require('../controllers/resumeController')

const router = Router()
const isDev = process.env.NODE_ENV === 'development' || !process.env.NODE_ENV

const makeLimiter = (opts) => rateLimit({ windowMs: 15 * 60 * 1000, standardHeaders: true, legacyHeaders: false, ...opts })

const aiLimiter = makeLimiter({
  max: isDev ? 60 : 20,
  keyGenerator: (req) => (req.userId ? `user:${req.userId}` : req.ip),
  message: { error: 'Too many AI requests. Please wait a few minutes and try again.' },
})

const guestStartLimiter = makeLimiter({
  max: isDev ? 30 : 5,
  skip: (req) => Boolean(req.userId),
  message: { error: 'Guest session limit reached. Sign in to start more interviews.' },
})

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } })

const resumeContextSchema = z.object({
  name: z.string().max(160).optional(),
  summary: z.string().max(3000).optional(),
  skills: z.array(z.string().max(100)).max(100).optional(),
  projects: z.array(z.object({ name: z.string().max(200).optional(), technologies: z.array(z.string().max(80)).max(30).optional(), description: z.string().max(1000).optional() })).max(20).optional(),
  experience: z.array(z.object({ role: z.string().max(160).optional(), company: z.string().max(160).optional(), duration: z.string().max(120).optional(), summary: z.string().max(800).optional() })).max(20).optional(),
}).passthrough()

const startSchema = z.object({
  role: z.string().trim().max(120).default(''),
  category: z.string().trim().max(80).default('General'),
  experience: z.string().min(1).max(60).default('Fresher'),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  mode: z.enum(['questions', 'quiz']).default('questions'),
  timerMinutes: z.coerce.number().int().min(0).max(120).default(0),
  count: z.coerce.number().int().min(1).max(MAX_QUESTIONS_PER_SESSION).default(5),
  questions: z.array(z.any()).max(MAX_QUESTIONS_PER_SESSION).optional(),
  resumeContext: resumeContextSchema.optional(),
})

const answerVal = z.union([z.string().max(MAX_ANSWER_CHARS, `Each answer must be at most ${MAX_ANSWER_CHARS} characters`), z.number()])

const submitSchema = z.object({
  answers: z
    .array(z.union([
      answerVal,
      z.object({
        answer: answerVal.optional().default(''),
        notes: z.string().max(MAX_NOTE_CHARS, `Notes must be at most ${MAX_NOTE_CHARS} characters`).optional().default(''),
        followUpPrompt: z.string().max(MAX_FOLLOWUP_CHARS).optional().default(''),
      }),
    ]))
    .min(1, 'Answers are required')
    .max(MAX_QUESTIONS_PER_SESSION, `At most ${MAX_QUESTIONS_PER_SESSION} answers are allowed`),
})

const probeSchema = z.object({
  questionIndex: z.coerce.number().int().min(0).max(MAX_QUESTIONS_PER_SESSION - 1),
  answer: z.string().max(MAX_ANSWER_CHARS).optional().default(''),
  candidateAnswer: z.string().max(MAX_ANSWER_CHARS).optional().default(''),
})

const notesSchema = z.object({
  notes: z.string().max(MAX_SESSION_NOTES_CHARS, `Notes must be at most ${MAX_SESSION_NOTES_CHARS} characters`).optional().default(''),
  questionIndex: z.coerce.number().int().min(0).max(MAX_QUESTIONS_PER_SESSION - 1).optional(),
})

router.post('/', optionalAuth, guestStartLimiter, validate(startSchema), wrap(interview.startInterview))
router.get('/', requireAuth, wrap(interview.listInterviews))
router.get('/resume/active', requireAuth, wrap(resume.getActiveResume))
router.delete('/resume/active', requireAuth, wrap(resume.removeActiveResume))
router.post('/resume', optionalAuth, guestStartLimiter, upload.single('resume'), wrap(resume.uploadResume))
router.get('/:id', optionalAuth, wrap(interview.getInterview))
router.post('/:id/probe', optionalAuth, aiLimiter, validate(probeSchema), wrap(interview.probeFollowUp))
router.post('/:id/submit', optionalAuth, aiLimiter, validate(submitSchema), wrap(interview.submitInterview))
router.patch('/:id/notes', optionalAuth, validate(notesSchema), wrap(interview.updateNotes))
router.delete('/:id', requireAuth, wrap(interview.deleteInterview))

module.exports = router
