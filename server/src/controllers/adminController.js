const mongoose = require('mongoose')
const User = require('../models/userModel')
const Interview = require('../models/interviewModel')
const Bookmark = require('../models/bookmarkModel')
const Resume = require('../models/resumeModel')
const Question = require('../models/questionModel')
const Setting = require('../models/settingModel')
const { getSetting } = require('../utils/settingsUtils')
const { escapeRegex } = require('../utils/textUtils')
const { getKeyPoolStatus, testAllKeyPool, testKeyById } = require('../services/aiService')
const { getEmailStatus, testEmailDelivery } = require('../services/emailService')

function isValidId(id) {
  return mongoose.isValidObjectId(id)
}

function calculatePercentage(questions = []) {
  if (!Array.isArray(questions) || questions.length === 0) return null
  if (questions.every((q) => q.score === undefined || q.score === null)) return null

  const earned = questions.reduce((sum, q) => sum + (Number(q.score) || 0), 0)
  const maxPoints = questions.length * 10
  return Math.max(0, Math.min(100, Math.round((earned / maxPoints) * 100)))
}

async function getOverview(_req, res) {
  const [
    totalUsers,
    verifiedUsers,
    blockedUsers,
    adminCount,
    totalInterviews,
    completedList,
    questionBankCount,
    recentUsers,
    recentInterviewsRaw,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ $or: [{ isEmailVerified: true }, { isVerified: true }] }),
    User.countDocuments({ isBlocked: true }),
    User.countDocuments({ role: 'admin' }),
    Interview.countDocuments({ isGuest: { $ne: true } }),
    Interview.find({ status: 'completed', isGuest: { $ne: true } }).select('overallScore questions').lean(),
    Question.countDocuments(),
    User.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select('name email role isVerified isEmailVerified isBlocked createdAt')
      .lean(),
    Interview.find({ isGuest: { $ne: true } })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('user', 'name email')
      .select('role difficulty status overallScore questions user createdAt')
      .lean(),
  ])

  const completedScores = completedList.map((item) => {
    const calculated = calculatePercentage(item.questions)
    return calculated !== null ? calculated : Number(item.overallScore) || 0
  })

  const avgScore =
    completedScores.length > 0
      ? Math.round(completedScores.reduce((sum, score) => sum + score, 0) / completedScores.length)
      : 0

  const recentInterviews = recentInterviewsRaw.map((item) => {
    const calculated = item.status === 'completed' ? calculatePercentage(item.questions) : null
    return {
      _id: item._id,
      role: item.role,
      difficulty: item.difficulty,
      status: item.status,
      overallScore: calculated !== null ? calculated : item.overallScore,
      questionCount: Array.isArray(item.questions) ? item.questions.length : 0,
      userName: item.user?.name || 'Deleted User',
      userEmail: item.user?.email || '',
      createdAt: item.createdAt,
    }
  })

  res.json({
    stats: {
      totalUsers,
      verifiedUsers,
      blockedUsers,
      adminCount,
      totalInterviews,
      completedInterviews: completedList.length,
      avgScore,
      questionBankCount,
    },
    recentUsers: recentUsers.map((u) => ({
      _id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
      isVerified: Boolean(u.isEmailVerified || u.isVerified),
      createdAt: u.createdAt,
    })),
    recentInterviews,
  })
}

async function listUsers(req, res) {
  const search = String(req.query.search || '').trim()
  const roleFilter = String(req.query.role || 'all').trim()
  const statusFilter = String(req.query.status || 'all').trim()

  const conditions = []
  if (roleFilter === 'user' || roleFilter === 'admin') {
    conditions.push({ role: roleFilter })
  }
  if (statusFilter === 'blocked') {
    conditions.push({ isBlocked: true })
  } else if (statusFilter === 'active') {
    conditions.push({ isBlocked: { $ne: true } })
  } else if (statusFilter === 'pending') {
    conditions.push({ isEmailVerified: { $ne: true }, isVerified: { $ne: true } })
  }
  if (search) {
    const safePattern = new RegExp(escapeRegex(search), 'i')
    conditions.push({ $or: [{ name: safePattern }, { email: safePattern }] })
  }

  const query = conditions.length > 0 ? { $and: conditions } : {}

  const users = await User.find(query)
    .sort({ createdAt: -1 })
    .limit(200)
    .select('name email role isVerified isEmailVerified isBlocked blockedAt blockedReason resumeFileName createdAt')
    .lean()

  const userIds = users.map((u) => u._id)
  const interviewStats = await Interview.aggregate([
    { $match: { user: { $in: userIds } } },
    {
      $group: {
        _id: '$user',
        count: { $sum: 1 },
        completedCount: {
          $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
        },
      },
    },
  ])

  const statMap = new Map()
  interviewStats.forEach((row) => {
    statMap.set(String(row._id), row)
  })

  const formattedUsers = users.map((u) => {
    const stats = statMap.get(String(u._id))
    return {
      _id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
      isVerified: Boolean(u.isEmailVerified || u.isVerified),
      isBlocked: Boolean(u.isBlocked),
      blockedAt: u.blockedAt || null,
      blockedReason: u.blockedReason || '',
      hasResume: Boolean(u.resumeFileName),
      interviewCount: stats?.count || 0,
      completedCount: stats?.completedCount || 0,
      createdAt: u.createdAt,
    }
  })

  res.json({ users: formattedUsers })
}

async function getUserDetails(req, res) {
  const { id } = req.params
  if (!isValidId(id)) return res.status(400).json({ error: 'Invalid user ID' })

  const user = await User.findById(id)
    .select('name email role isVerified isEmailVerified verifiedAt isBlocked blockedAt blockedReason bio resumeFileName createdAt')
    .lean()
  if (!user) return res.status(404).json({ error: 'User not found' })

  const [interviews, bookmarkCount] = await Promise.all([
    Interview.find({ user: id })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('role category difficulty status overallScore questions createdAt')
      .lean(),
    Bookmark.countDocuments({ user: id }),
  ])

  const totalInterviews = await Interview.countDocuments({ user: id })
  const completedAll = await Interview.find({ user: id, status: 'completed' })
    .select('overallScore questions')
    .lean()

  const scores = completedAll.map((item) => {
    const pct = calculatePercentage(item.questions)
    return pct !== null ? pct : Number(item.overallScore) || 0
  })
  const avgScore =
    scores.length > 0 ? Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length) : 0

  res.json({
    user: {
      ...user,
      isVerified: Boolean(user.isEmailVerified || user.isVerified),
      isBlocked: Boolean(user.isBlocked),
    },
    stats: {
      totalInterviews,
      completedInterviews: completedAll.length,
      avgScore,
      bookmarkCount,
    },
    recentInterviews: interviews.map((item) => {
      const pct = item.status === 'completed' ? calculatePercentage(item.questions) : null
      return {
        _id: item._id,
        role: item.role,
        category: item.category,
        difficulty: item.difficulty,
        status: item.status,
        overallScore: pct !== null ? pct : item.overallScore,
        questionCount: Array.isArray(item.questions) ? item.questions.length : 0,
        createdAt: item.createdAt,
      }
    }),
  })
}

async function updateUserBlock(req, res) {
  const { id } = req.params
  const { isBlocked, reason } = req.body

  if (!isValidId(id)) return res.status(400).json({ error: 'Invalid user ID' })
  if (String(req.userId) === String(id) && isBlocked) {
    return res.status(400).json({ error: 'You cannot block your own account' })
  }

  const update = isBlocked
    ? {
        $set: {
          isBlocked: true,
          blockedAt: new Date(),
          blockedReason: String(reason || '').trim(),
        },
        // Bump tokenVersion so any active session is immediately revoked.
        $inc: { tokenVersion: 1 },
      }
    : {
        $set: {
          isBlocked: false,
          blockedAt: null,
          blockedReason: '',
        },
      }

  const user = await User.findByIdAndUpdate(id, update, { new: true })
    .select('name email role isVerified isEmailVerified isBlocked blockedAt blockedReason createdAt')
    .lean()
  if (!user) return res.status(404).json({ error: 'User not found' })

  res.json({
    user: {
      ...user,
      isVerified: Boolean(user.isEmailVerified || user.isVerified),
      isBlocked: Boolean(user.isBlocked),
    },
  })
}

async function forceSignOutUser(req, res) {
  const { id } = req.params
  if (!isValidId(id)) return res.status(400).json({ error: 'Invalid user ID' })
  if (String(req.userId) === String(id)) {
    return res.status(400).json({ error: 'Use Sign out in the top menu to end your own session' })
  }

  const user = await User.findByIdAndUpdate(
    id,
    { $inc: { tokenVersion: 1 } },
    { new: true }
  ).select('_id name')
  if (!user) return res.status(404).json({ error: 'User not found' })

  res.json({ ok: true })
}

async function updateUserRole(req, res) {
  const { id } = req.params
  const { role } = req.body

  if (!isValidId(id)) return res.status(400).json({ error: 'Invalid user ID' })
  if (String(req.userId) === String(id) && role !== 'admin') {
    return res.status(400).json({ error: 'You cannot remove your own admin access' })
  }

  const user = await User.findByIdAndUpdate(id, { role }, { new: true })
    .select('name email role isVerified isEmailVerified createdAt')
    .lean()
  if (!user) return res.status(404).json({ error: 'User not found' })

  res.json({
    user: {
      ...user,
      isVerified: Boolean(user.isEmailVerified || user.isVerified),
    },
  })
}

async function updateUserVerification(req, res) {
  const { id } = req.params
  const { isVerified } = req.body

  if (!isValidId(id)) return res.status(400).json({ error: 'Invalid user ID' })

  const update = {
    isVerified,
    isEmailVerified: isVerified,
    verifiedAt: isVerified ? new Date() : null,
  }

  const user = await User.findByIdAndUpdate(id, update, { new: true })
    .select('name email role isVerified isEmailVerified createdAt')
    .lean()
  if (!user) return res.status(404).json({ error: 'User not found' })

  res.json({
    user: {
      ...user,
      isVerified: Boolean(user.isEmailVerified || user.isVerified),
    },
  })
}

async function deleteUser(req, res) {
  const { id } = req.params

  if (!isValidId(id)) return res.status(400).json({ error: 'Invalid user ID' })
  if (String(req.userId) === String(id)) {
    return res.status(400).json({ error: 'You cannot delete your own account from the admin panel' })
  }

  const deleted = await User.findByIdAndDelete(id)
  if (!deleted) return res.status(404).json({ error: 'User not found' })

  await Promise.all([
    Interview.deleteMany({ user: id }),
    Bookmark.deleteMany({ user: id }),
    Resume.deleteMany({ user: id }),
  ])

  res.json({ ok: true })
}

async function listQuestions(req, res) {
  const search = String(req.query.search || '').trim()
  const difficulty = String(req.query.difficulty || 'all').trim()

  const query = {}
  if (['easy', 'medium', 'hard'].includes(difficulty)) {
    query.difficulty = difficulty
  }
  if (search) {
    const safePattern = new RegExp(escapeRegex(search), 'i')
    query.$or = [{ role: safePattern }, { prompt: safePattern }]
  }

  const questions = await Question.find(query).sort({ createdAt: -1 }).limit(300).lean()
  res.json({ questions })
}

async function createQuestion(req, res) {
  const { role, difficulty, prompt } = req.body
  const question = await Question.create({
    role: role.trim(),
    difficulty,
    prompt: prompt.trim(),
  })
  res.status(201).json({ question })
}

async function deleteQuestion(req, res) {
  const { id } = req.params
  if (!isValidId(id)) return res.status(400).json({ error: 'Invalid question ID' })

  const result = await Question.deleteOne({ _id: id })
  if (result.deletedCount === 0) return res.status(404).json({ error: 'Question not found' })
  res.json({ ok: true })
}

async function getSettings(_req, res) {
  const [verificationRequired, allowGuestInterviews, apiKeys, emailStatus] = await Promise.all([
    getSetting('verificationRequired', false),
    getSetting('allowGuestInterviews', true),
    getKeyPoolStatus(),
    getEmailStatus(),
  ])

  res.json({
    settings: {
      verificationRequired: verificationRequired === true || verificationRequired === 'true',
      allowGuestInterviews: allowGuestInterviews === true || allowGuestInterviews === 'true',
    },
    apiKeys,
    emailStatus,
  })
}

async function updateSettings(req, res) {
  const { verificationRequired, allowGuestInterviews } = req.body
  const updates = []

  if (typeof verificationRequired === 'boolean') {
    updates.push(
      Setting.findOneAndUpdate(
        { key: 'verificationRequired' },
        { value: verificationRequired },
        { upsert: true, new: true }
      )
    )
  }
  if (typeof allowGuestInterviews === 'boolean') {
    updates.push(
      Setting.findOneAndUpdate(
        { key: 'allowGuestInterviews' },
        { value: allowGuestInterviews },
        { upsert: true, new: true }
      )
    )
  }
  await Promise.all(updates)

  const [savedVerify, savedGuest] = await Promise.all([
    getSetting('verificationRequired', false),
    getSetting('allowGuestInterviews', true),
  ])

  res.json({
    ok: true,
    settings: {
      verificationRequired: savedVerify === true || savedVerify === 'true',
      allowGuestInterviews: savedGuest === true || savedGuest === 'true',
    },
  })
}

async function addApiKey(req, res) {
  const label = String(req.body.label || '').trim()
  const key = String(req.body.key || '').trim()

  const existingDoc = await Setting.findOne({ key: 'gemini_api_keys' }).lean()
  const list = Array.isArray(existingDoc?.value) ? [...existingDoc.value] : []

  const alreadyExists = list.some((item) => {
    const raw = typeof item === 'object' && item?.key ? item.key : item
    return String(raw).trim() === key
  })
  if (alreadyExists) {
    return res.status(409).json({ error: 'This API key is already saved' })
  }

  list.push({ label: label || `Custom Key #${list.length + 1}`, key })
  await Setting.findOneAndUpdate(
    { key: 'gemini_api_keys' },
    { value: list },
    { upsert: true, new: true }
  )

  const apiKeys = await getKeyPoolStatus()
  res.status(201).json({ ok: true, apiKeys })
}

async function removeApiKey(req, res) {
  const index = Number(req.params.index)
  if (!Number.isInteger(index) || index < 0) {
    return res.status(400).json({ error: 'Invalid API key index' })
  }

  const existingDoc = await Setting.findOne({ key: 'gemini_api_keys' }).lean()
  const list = Array.isArray(existingDoc?.value) ? [...existingDoc.value] : []
  if (index >= list.length) {
    return res.status(404).json({ error: 'API key not found' })
  }

  list.splice(index, 1)
  await Setting.findOneAndUpdate(
    { key: 'gemini_api_keys' },
    { value: list },
    { upsert: true, new: true }
  )

  const apiKeys = await getKeyPoolStatus()
  res.json({ ok: true, apiKeys })
}

async function testApiKeys(req, res) {
  const keyId = req.body?.id
  if (keyId) {
    try {
      const result = await testKeyById(String(keyId))
      return res.json({ results: [result] })
    } catch (err) {
      return res.status(404).json({ error: err.message || 'API key not found' })
    }
  }

  const results = await testAllKeyPool()
  res.json({ results })
}

async function testEmail(req, res) {
  const targetEmail = String(req.body.email || '').trim()
  const result = await testEmailDelivery(targetEmail)
  res.json(result)
}

module.exports = {
  getOverview,
  listUsers,
  getUserDetails,
  updateUserRole,
  updateUserVerification,
  updateUserBlock,
  forceSignOutUser,
  deleteUser,
  listQuestions,
  createQuestion,
  deleteQuestion,
  getSettings,
  updateSettings,
  addApiKey,
  removeApiKey,
  testApiKeys,
  testEmail,
}
