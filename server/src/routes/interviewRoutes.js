const { Router } = require('express')
const multer = require('multer')
const rateLimit = require('express-rate-limit')
const { z } = require('zod')
const { validate } = require('../middleware/validateMiddleware')
const { requireAuth } = require('../middleware/authMiddleware')
const { wrap } = require('../utils/asyncHandler')
const {
  MAX_ANSWER_CHARS,
  MAX_NOTE_CHARS,
  MAX_FOLLOWUP_CHARS,
  MAX_SESSION_NOTES_CHARS,
  MAX_QUESTIONS_PER_SESSION,
} = require('../utils/aiSecurity')
const interview = require('../controllers/interviewController')

const router = Router()
const isDev = process.env.NODE_ENV === 'development' || !process.env.NODE_ENV

// Dedicated limiter for AI-backed endpoints to prevent token/cost abuse.
const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 60 : 20,
  keyGenerator: (req) => (req.userId ? `user:${req.userId}` : req.ip),
  message: { error: 'Too many AI requests. Please wait a few minutes and try again.' },
  standardHeaders: true,
  legacyHeaders: false,
})

router.use(requireAuth) // all interview routes require a signed-in user

// Resume upload: keep the PDF in memory (no disk) and cap it at 5 MB.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
})

const startSchema = z.object({
  // Form fields are only required when the user has no saved resume.
  role: z.string().trim().max(120).default(''),
  category: z.string().trim().max(80).default('General'),
  experience: z.string().min(1).max(60).default('Fresher'),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  mode: z.enum(['questions', 'quiz']).default('questions'),
  timerMinutes: z.coerce.number().int().min(0).max(120).default(0),
  count: z.coerce.number().int().min(1).max(MAX_QUESTIONS_PER_SESSION).default(5),
  questions: z.array(z.any()).max(MAX_QUESTIONS_PER_SESSION).optional(),
})

const answerValueSchema = z.union([
  z.string().max(MAX_ANSWER_CHARS, `Each answer must be at most ${MAX_ANSWER_CHARS} characters`),
  z.number(),
])

// answers can be strings/numbers (legacy/quiz) or structured objects from the workbench.
const answerEntrySchema = z.union([
  answerValueSchema,
  z.object({
    answer: answerValueSchema.optional().default(''),
    notes: z.string().max(MAX_NOTE_CHARS, `Notes must be at most ${MAX_NOTE_CHARS} characters`).optional().default(''),
    followUpPrompt: z.string().max(MAX_FOLLOWUP_CHARS).optional().default(''),
  }),
])

const submitSchema = z.object({
  answers: z
    .array(answerEntrySchema)
    .min(1, 'Answers are required')
    .max(MAX_QUESTIONS_PER_SESSION, `At most ${MAX_QUESTIONS_PER_SESSION} answers are allowed`),
})

const probeSchema = z.object({
  questionIndex: z.coerce.number().int().min(0).max(MAX_QUESTIONS_PER_SESSION - 1),
  answer: z.string().max(MAX_ANSWER_CHARS, `Answer must be at most ${MAX_ANSWER_CHARS} characters`).optional().default(''),
  candidateAnswer: z.string().max(MAX_ANSWER_CHARS, `Answer must be at most ${MAX_ANSWER_CHARS} characters`).optional().default(''),
})

const notesSchema = z.object({
  notes: z.string().max(MAX_SESSION_NOTES_CHARS, `Notes must be at most ${MAX_SESSION_NOTES_CHARS} characters`).optional().default(''),
  questionIndex: z.coerce.number().int().min(0).max(MAX_QUESTIONS_PER_SESSION - 1).optional(),
})

router.post('/', validate(startSchema), wrap(interview.startInterview))
router.get('/', wrap(interview.listInterviews))
router.get('/resume/active', wrap(interview.getActiveResume))
router.delete('/resume/active', wrap(interview.removeActiveResume))
router.post('/resume', upload.single('resume'), wrap(interview.uploadResume))
router.get('/:id', wrap(interview.getInterview))
router.post('/:id/probe', aiLimiter, validate(probeSchema), wrap(interview.probeFollowUp))
router.post('/:id/submit', aiLimiter, validate(submitSchema), wrap(interview.submitInterview))
router.patch('/:id/notes', validate(notesSchema), wrap(interview.updateNotes))
router.delete('/:id', wrap(interview.deleteInterview))

module.exports = router
