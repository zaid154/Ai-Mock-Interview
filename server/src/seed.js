require('./config/env')
const mongoose = require('mongoose')
const bcrypt = require('bcryptjs')
const User = require('./models/userModel')
const Question = require('./models/questionModel')

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/mockmate'

const questions = [
  // Frontend
  {
    role: 'Frontend Engineer',
    difficulty: 'easy',
    prompt: 'Explain how closures work in JavaScript event callbacks and what causes memory leaks if listeners are not cleaned up.',
  },
  {
    role: 'Frontend Engineer',
    difficulty: 'medium',
    prompt: 'In a React dashboard rendering thousands of rows, how do you use virtualization, useTransition, and memoization to avoid UI lag?',
  },
  {
    role: 'Frontend Engineer',
    difficulty: 'hard',
    prompt: 'Walk through how you diagnose detached DOM nodes and increasing memory usage in a React SPA using Chrome DevTools.',
  },

  // Backend
  {
    role: 'Backend Developer',
    difficulty: 'easy',
    prompt: 'Compare PUT, POST, and PATCH in REST APIs, and explain why PUT must be idempotent.',
  },
  {
    role: 'Backend Developer',
    difficulty: 'medium',
    prompt: 'How do you design an idempotent payment webhook receiver in Express.js so duplicate webhook events never double-process an order?',
  },
  {
    role: 'Backend Developer',
    difficulty: 'hard',
    prompt: 'A database query suddenly jumped from 25ms to 3s under load. How do you inspect the query plan and fix it with compound indexes?',
  },

  // Fullstack
  {
    role: 'Fullstack Developer',
    difficulty: 'easy',
    prompt: 'What triggers a CORS preflight OPTIONS request, and how do you safely configure CORS with cookies or credentials?',
  },
  {
    role: 'Fullstack Developer',
    difficulty: 'medium',
    prompt: 'Design a JWT auth flow with short-lived access tokens, refresh tokens, and immediate session revocation.',
  },
  {
    role: 'Fullstack Developer',
    difficulty: 'hard',
    prompt: 'How would you debug and fix a slow full-stack dashboard endpoint taking over 3 seconds end-to-end?',
  },

  // System Design
  {
    role: 'System Design Architect',
    difficulty: 'medium',
    prompt: 'Compare Cache-Aside, Write-Through, and Write-Behind caching with Redis, and explain how to prevent cache stampedes.',
  },

  // Product
  {
    role: 'Product Engineer',
    difficulty: 'easy',
    prompt: 'When shipping a new user-facing feature under tight deadlines, how do you balance speed, observability, and edge-case handling?',
  },
  {
    role: 'Product Engineer',
    difficulty: 'medium',
    prompt: 'You are launching a collaborative feature with strict latency limits. Which product metrics do you instrument first and what trade-offs do you make?',
  },

  // Data
  {
    role: 'Data Analyst',
    difficulty: 'easy',
    prompt: 'Explain the difference between WHERE and HAVING in SQL, and when to use window functions instead of GROUP BY.',
  },
  {
    role: 'Data Analyst',
    difficulty: 'medium',
    prompt: 'How would you write a SQL query to measure 30-day cohort retention and optimize it for millions of event rows?',
  },
]

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI)
    console.log('Connected to MongoDB')

    // 1. Replace fallback question bank with clean aligned questions
    await Question.deleteMany({})
    await Question.insertMany(questions)
    console.log(`Fallback questions seeded (${questions.length} total).`)

    // 2. Remove any temporary audit/test users
    const cleaned = await User.deleteMany({ email: /^test_(audit|revoke)_\d+@example\.com$/i })
    if (cleaned.deletedCount) console.log(`Removed ${cleaned.deletedCount} temporary test user(s).`)

    // 3. Seed single admin from env vars (no hardcoded password in git)
    const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase()
    const adminPassword = process.env.ADMIN_PASSWORD || ''
    const adminName = (process.env.ADMIN_NAME || 'Mohd Zaid').trim()

    if (!adminEmail || !adminPassword) {
      console.log('Skipping admin seed (set ADMIN_EMAIL and ADMIN_PASSWORD to seed admin).')
      process.exit(0)
    }

    // Ensure only this email has admin role
    await User.updateMany({ role: 'admin', email: { $ne: adminEmail } }, { $set: { role: 'user' } })

    const passwordHash = await bcrypt.hash(adminPassword, 10)
    const existing = await User.findOne({ email: adminEmail })

    if (!existing) {
      await User.create({
        name: adminName,
        email: adminEmail,
        passwordHash,
        role: 'admin',
        isVerified: true,
        isEmailVerified: true,
        registrationCompleted: true,
        verifiedAt: new Date(),
      })
      console.log(`Admin account created: ${adminEmail}`)
    } else {
      existing.name = adminName
      existing.passwordHash = passwordHash
      existing.role = 'admin'
      existing.isVerified = true
      existing.isEmailVerified = true
      existing.registrationCompleted = true
      existing.isBlocked = false
      existing.verifiedAt = existing.verifiedAt || new Date()
      await existing.save()
      console.log(`Admin account updated: ${adminEmail}`)
    }

    console.log('Database seeding completed successfully.')
    process.exit(0)
  } catch (error) {
    console.error('Seeding error:', error)
    process.exit(1)
  }
}

seed()
