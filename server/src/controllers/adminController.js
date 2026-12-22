const mongoose = require('mongoose')
const User = require('../models/userModel')
const Interview = require('../models/interviewModel')
const Bookmark = require('../models/bookmarkModel')
const Resume = require('../models/resumeModel')
const Question = require('../models/questionModel')
const Setting = require('../models/settingModel')
const { getSetting } = require('../utils/settings')
const { escapeRegex } = require('../utils/text')
const { getKeyPoolStatus, testAllKeyPool, testKeyById } = require('../services/aiService')
const { getEmailStatus, testEmailDelivery } = require('../services/emailService')

const isValidId = (id) => mongoose.isValidObjectId(id)
const asBool = (val) => val === true || val === 'true'
const setSetting = (key, value) => Setting.findOneAndUpdate({ key }, { value }, { upsert: true, new: true })

function scorePct(questions = []) {
  if (!Array.isArray(questions) || !questions.length || questions.every((q) => q.score == null)) return null
  const earned = questions.reduce((sum, q) => sum + (Number(q.score) || 0), 0)
  return Math.max(0, Math.min(100, Math.round((earned / (questions.length * 10)) * 100)))
}

function avgScoreOf(list = []) {
  if (!list.length) return 0
  const total = list.reduce((sum, item) => sum + (scorePct(item.questions) ?? Number(item.overallScore) ?? 0), 0)
  return Math.round(total / list.length)
}

async function readAppSettings() {
  const [verificationRequired, allowGuestInterviews] = await Promise.all([
    getSetting('verificationRequired', false),
    getSetting('allowGuestInterviews', true),
  ])
  return {
    verificationRequired: asBool(verificationRequired),
    allowGuestInterviews: asBool(allowGuestInterviews),
  }
}

async function getOverview(_req, res) {
  const [totalUsers, verifiedUsers, blockedUsers, adminCount, totalInterviews, completedList, questionBankCount, recentUsers, recentInterviewsRaw] =
    await Promise.all([
      User.countDocuments(),
      User.countDocuments({ $or: [{ isEmailVerified: true }, { isVerified: true }] }),
      User.countDocuments({ isBlocked: true }),
      User.countDocuments({ role: 'admin' }),
      Interview.countDocuments({ isGuest: { $ne: true } }),
      Interview.find({ status: 'completed', isGuest: { $ne: true } }).select('overallScore questions').lean(),
      Question.countDocuments(),
      User.find().sort({ createdAt: -1 }).limit(5).select('name email role isVerified isEmailVerified createdAt').lean(),
      Interview.find({ isGuest: { $ne: true } })
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('user', 'name email')
        .select('role difficulty status overallScore questions user createdAt')
        .lean(),
    ])

  res.json({
    stats: {
      totalUsers,
      verifiedUsers,
      blockedUsers,
      adminCount,
      totalInterviews,
      completedInterviews: completedList.length,
      avgScore: avgScoreOf(completedList),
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
    recentInterviews: recentInterviewsRaw.map((item) => ({
      _id: item._id,
      role: item.role,
      difficulty: item.difficulty,
      status: item.status,
      overallScore: item.status === 'completed' ? (scorePct(item.questions) ?? item.overallScore) : item.overallScore,
      questionCount: item.questions?.length || 0,
      userName: item.user?.name || 'Deleted User',
      userEmail: item.user?.email || '',
      createdAt: item.createdAt,
    })),
  })
}

async function listUsers(req, res) {
  const search = String(req.query.search || '').trim()
  const roleFilter = String(req.query.role || 'all').trim()
  const statusFilter = String(req.query.status || 'all').trim()

  const filters = []
  if (roleFilter === 'user' || roleFilter === 'admin') filters.push({ role: roleFilter })
  if (statusFilter === 'blocked') filters.push({ isBlocked: true })
  else if (statusFilter === 'active') filters.push({ isBlocked: { $ne: true } })
  else if (statusFilter === 'pending') filters.push({ isEmailVerified: { $ne: true }, isVerified: { $ne: true } })

  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i')
    filters.push({ $or: [{ name: rx }, { email: rx }] })
  }

  const users = await User.find(filters.length ? { $and: filters } : {})
    .sort({ createdAt: -1 })
    .limit(200)
    .select('name email role isVerified isEmailVerified isBlocked blockedAt blockedReason resumeFileName createdAt')
    .lean()

  const stats = await Interview.aggregate([
    { $match: { user: { $in: users.map((u) => u._id) } } },
    { $group: { _id: '$user', count: { $sum: 1 }, completedCount: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } } } },
  ])
  const statMap = new Map(stats.map((row) => [String(row._id), row]))

  res.json({
    users: users.map((u) => {
      const s = statMap.get(String(u._id))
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
        interviewCount: s?.count || 0,
        completedCount: s?.completedCount || 0,
        createdAt: u.createdAt,
      }
    }),
  })
}

async function getUserDetails(req, res) {
  const { id } = req.params
  if (!isValidId(id)) return res.status(400).json({ error: 'Invalid user ID' })

  const user = await User.findById(id)
    .select('name email role isVerified isEmailVerified verifiedAt isBlocked blockedAt blockedReason bio resumeFileName createdAt')
    .lean()
  if (!user) return res.status(404).json({ error: 'User not found' })

  const [interviews, bookmarkCount, totalInterviews, completedAll] = await Promise.all([
    Interview.find({ user: id }).sort({ createdAt: -1 }).limit(10).select('role category difficulty status overallScore questions createdAt').lean(),
    Bookmark.countDocuments({ user: id }),
    Interview.countDocuments({ user: id }),
    Interview.find({ user: id, status: 'completed' }).select('overallScore questions').lean(),
  ])

  res.json({
    user: { ...user, isVerified: Boolean(user.isEmailVerified || user.isVerified), isBlocked: Boolean(user.isBlocked) },
    stats: {
      totalInterviews,
      completedInterviews: completedAll.length,
      avgScore: avgScoreOf(completedAll),
      bookmarkCount,
    },
    recentInterviews: interviews.map((item) => ({
      _id: item._id,
      role: item.role,
      category: item.category,
      difficulty: item.difficulty,
      status: item.status,
      overallScore: item.status === 'completed' ? (scorePct(item.questions) ?? item.overallScore) : item.overallScore,
      questionCount: item.questions?.length || 0,
      createdAt: item.createdAt,
    })),
  })
}

async function updateUserBlock(req, res) {
  const { id } = req.params
  const { isBlocked, reason } = req.body
  if (!isValidId(id)) return res.status(400).json({ error: 'Invalid user ID' })
  if (String(req.userId) === String(id) && isBlocked) return res.status(400).json({ error: 'You cannot block your own account' })

  const update = isBlocked
    ? { $set: { isBlocked: true, blockedAt: new Date(), blockedReason: String(reason || '').trim() }, $inc: { tokenVersion: 1 } }
    : { $set: { isBlocked: false, blockedAt: null, blockedReason: '' } }

  const user = await User.findByIdAndUpdate(id, update, { new: true })
    .select('name email role isVerified isEmailVerified isBlocked blockedAt blockedReason createdAt')
    .lean()
  if (!user) return res.status(404).json({ error: 'User not found' })

  res.json({ user: { ...user, isVerified: Boolean(user.isEmailVerified || user.isVerified), isBlocked: Boolean(user.isBlocked) } })
}

async function forceSignOutUser(req, res) {
  const { id } = req.params
  if (!isValidId(id)) return res.status(400).json({ error: 'Invalid user ID' })
  if (String(req.userId) === String(id)) return res.status(400).json({ error: 'Use Sign out in the top menu to end your own session' })

  const user = await User.findByIdAndUpdate(id, { $inc: { tokenVersion: 1 } }, { new: true }).select('_id')
  if (!user) return res.status(404).json({ error: 'User not found' })
  res.json({ ok: true })
}

async function updateUserRole(req, res) {
  const { id } = req.params
  const { role } = req.body
  if (!isValidId(id)) return res.status(400).json({ error: 'Invalid user ID' })
  if (String(req.userId) === String(id) && role !== 'admin') return res.status(400).json({ error: 'You cannot remove your own admin access' })

  const user = await User.findByIdAndUpdate(id, { role }, { new: true }).select('name email role isVerified isEmailVerified createdAt').lean()
  if (!user) return res.status(404).json({ error: 'User not found' })
  res.json({ user: { ...user, isVerified: Boolean(user.isEmailVerified || user.isVerified) } })
}

async function updateUserVerification(req, res) {
  const { id } = req.params
  const { isVerified } = req.body
  if (!isValidId(id)) return res.status(400).json({ error: 'Invalid user ID' })

  const user = await User.findByIdAndUpdate(
    id,
    { isVerified, isEmailVerified: isVerified, verifiedAt: isVerified ? new Date() : null },
    { new: true }
  ).select('name email role isVerified isEmailVerified createdAt').lean()
  if (!user) return res.status(404).json({ error: 'User not found' })
  res.json({ user: { ...user, isVerified: Boolean(user.isEmailVerified || user.isVerified) } })
}

async function deleteUser(req, res) {
  const { id } = req.params
  if (!isValidId(id)) return res.status(400).json({ error: 'Invalid user ID' })
  if (String(req.userId) === String(id)) return res.status(400).json({ error: 'You cannot delete your own account from the admin panel' })

  const deleted = await User.findByIdAndDelete(id)
  if (!deleted) return res.status(404).json({ error: 'User not found' })

  await Promise.all([Interview.deleteMany({ user: id }), Bookmark.deleteMany({ user: id }), Resume.deleteMany({ user: id })])
  res.json({ ok: true })
}

async function listQuestions(req, res) {
  const search = String(req.query.search || '').trim()
  const difficulty = String(req.query.difficulty || 'all').trim()
  const query = {}
  if (['easy', 'medium', 'hard'].includes(difficulty)) query.difficulty = difficulty
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i')
    query.$or = [{ role: rx }, { prompt: rx }]
  }
  const questions = await Question.find(query).sort({ createdAt: -1 }).limit(300).lean()
  res.json({ questions })
}

async function createQuestion(req, res) {
  const question = await Question.create({
    role: req.body.role.trim(),
    difficulty: req.body.difficulty,
    prompt: req.body.prompt.trim(),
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
  const [settings, apiKeys, emailStatus] = await Promise.all([readAppSettings(), getKeyPoolStatus(), getEmailStatus()])
  res.json({ settings, apiKeys, emailStatus })
}

async function updateSettings(req, res) {
  const { verificationRequired, allowGuestInterviews } = req.body
  const updates = []
  if (typeof verificationRequired === 'boolean') updates.push(setSetting('verificationRequired', verificationRequired))
  if (typeof allowGuestInterviews === 'boolean') updates.push(setSetting('allowGuestInterviews', allowGuestInterviews))
  await Promise.all(updates)
  res.json({ ok: true, settings: await readAppSettings() })
}

async function addApiKey(req, res) {
  const label = String(req.body.label || '').trim()
  const key = String(req.body.key || '').trim()
  const doc = await Setting.findOne({ key: 'gemini_api_keys' }).lean()
  const list = Array.isArray(doc?.value) ? [...doc.value] : []

  if (list.some((item) => String(typeof item === 'object' ? item?.key : item).trim() === key)) {
    return res.status(409).json({ error: 'This API key is already saved' })
  }
  list.push({ label: label || `Custom Key #${list.length + 1}`, key })
  await setSetting('gemini_api_keys', list)
  res.status(201).json({ ok: true, apiKeys: await getKeyPoolStatus() })
}

async function removeApiKey(req, res) {
  const index = Number(req.params.index)
  if (!Number.isInteger(index) || index < 0) return res.status(400).json({ error: 'Invalid API key index' })

  const doc = await Setting.findOne({ key: 'gemini_api_keys' }).lean()
  const list = Array.isArray(doc?.value) ? [...doc.value] : []
  if (index >= list.length) return res.status(404).json({ error: 'API key not found' })

  list.splice(index, 1)
  await setSetting('gemini_api_keys', list)
  res.json({ ok: true, apiKeys: await getKeyPoolStatus() })
}

async function testApiKeys(req, res) {
  if (req.body?.id) {
    try {
      return res.json({ results: [await testKeyById(String(req.body.id))] })
    } catch (err) {
      return res.status(404).json({ error: err.message || 'API key not found' })
    }
  }
  res.json({ results: await testAllKeyPool() })
}

async function testEmail(req, res) {
  res.json(await testEmailDelivery(String(req.body.email || '').trim()))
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
