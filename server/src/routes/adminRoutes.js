const { Router } = require('express')
const { z } = require('zod')
const { requireAuth, requireAdmin } = require('../middleware/authMiddleware')
const { validate } = require('../middleware/validateMiddleware')
const { wrap } = require('../utils/asyncHandler')
const admin = require('../controllers/adminController')

const router = Router()

// Every admin route requires a logged-in user with role === 'admin'.
router.use(requireAuth, requireAdmin)

const roleSchema = z.object({
  role: z.enum(['user', 'admin']),
})

const verificationSchema = z.object({
  isVerified: z.boolean(),
})

const blockSchema = z.object({
  isBlocked: z.boolean(),
  reason: z.string().trim().max(300).optional().default(''),
})

const questionSchema = z.object({
  role: z.string().trim().min(2, 'Role is required').max(100),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  prompt: z.string().trim().min(10, 'Question prompt must be at least 10 characters').max(1500),
})

const settingsSchema = z.object({
  verificationRequired: z.boolean().optional(),
  allowGuestInterviews: z.boolean().optional(),
})

const apiKeySchema = z.object({
  label: z.string().trim().max(60).optional().default(''),
  key: z.string().trim().min(10, 'Enter a valid API key').max(200),
})

const testEmailSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
})

router.get('/overview', wrap(admin.getOverview))

router.get('/users', wrap(admin.listUsers))
router.get('/users/:id', wrap(admin.getUserDetails))
router.patch('/users/:id/role', validate(roleSchema), wrap(admin.updateUserRole))
router.patch('/users/:id/verify', validate(verificationSchema), wrap(admin.updateUserVerification))
router.patch('/users/:id/block', validate(blockSchema), wrap(admin.updateUserBlock))
router.post('/users/:id/sign-out', wrap(admin.forceSignOutUser))
router.delete('/users/:id', wrap(admin.deleteUser))

router.get('/questions', wrap(admin.listQuestions))
router.post('/questions', validate(questionSchema), wrap(admin.createQuestion))
router.delete('/questions/:id', wrap(admin.deleteQuestion))

router.get('/settings', wrap(admin.getSettings))
router.patch('/settings', validate(settingsSchema), wrap(admin.updateSettings))
router.post('/api-keys', validate(apiKeySchema), wrap(admin.addApiKey))
router.delete('/api-keys/:index', wrap(admin.removeApiKey))
router.post('/api-keys/test', wrap(admin.testApiKeys))
router.post('/email/test', validate(testEmailSchema), wrap(admin.testEmail))

module.exports = router
