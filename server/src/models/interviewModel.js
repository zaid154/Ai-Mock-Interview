const mongoose = require('mongoose')
const { Schema } = mongoose

// One question inside an interview. For "questions" mode we use prompt/answer/
// score/feedback. For "quiz" mode we also use options/correctIndex/selectedIndex.
const questionSchema = new Schema(
  {
    prompt: { type: String, required: true },
    // questions mode
    answer: { type: String, default: '' },
    score: { type: Number, default: 0 },
    feedback: { type: String, default: '' },
    // quiz mode (multiple choice)
    options: { type: [String], default: undefined },
    correctIndex: { type: Number, default: null },
    selectedIndex: { type: Number, default: null },
    notes: { type: String, default: '' },
    // 4-pillar rubric breakdown & educational feedback
    rubric: {
      technicalAccuracy: { type: Number, default: 0 },
      depthAndTradeoffs: { type: Number, default: 0 },
      structureAndFlow: { type: Number, default: 0 },
      communication: { type: Number, default: 0 },
    },
    talkingPoints: { type: [String], default: [] },
    modelAnswer: { type: String, default: '' },
    followUpPrompt: { type: String, default: '' },
    followUpAnswer: { type: String, default: '' },
  },
  { _id: false },
)

const interviewSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    isGuest: { type: Boolean, default: false, index: true },
    guestToken: { type: String, default: null, select: false },
    // MongoDB automatically deletes guest interviews 24 hours after creation.
    expiresAt: { type: Date, default: null, index: { expireAfterSeconds: 0 } },
    role: { type: String, required: true },
    category: { type: String, default: 'General' },
    experience: { type: String, default: 'Fresher' },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    mode: { type: String, enum: ['questions', 'quiz'], default: 'questions' },
    usesResume: { type: Boolean, default: false },
    timerMinutes: { type: Number, default: 0 },
    status: { type: String, enum: ['in_progress', 'completed'], default: 'in_progress' },
    questions: [questionSchema],
    overallScore: { type: Number, default: 0 },
    summary: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { timestamps: true },
)

module.exports = mongoose.models.Interview || mongoose.model('Interview', interviewSchema)
