# MockMate AI — Backend REST API

The backend server for MockMate AI is an Express application built with Node.js and MongoDB (via Mongoose).

## File Structure

- **`config/`**: Database connection (`db.js`) and environment loader (`env.js`).
- **`models/`**: Mongoose schemas (`User`, `Interview`, `Question`, `Bookmark`, `Resume`, `Setting`).
- **`routes/`**: Express routes (`authRoutes.js`, `interviewRoutes.js`, `bookmarkRoutes.js`, `adminRoutes.js`).
- **`controllers/`**: Domain request handlers:
  - `authController.js`: Register, login, OTP verification, password reset, profile updates.
  - `resumeController.js`: PDF upload (`unpdf`), SHA-256 deduplication, active resume sync.
  - `interviewController.js`: Start, list, get, submit, follow-up probes, notes, delete sessions.
  - `bookmarkController.js`: List, toggle, and delete saved questions.
  - `adminController.js`: Overview metrics, user management, question bank, settings, API key & email diagnostics.
- **`services/ai/`**: Task-based Gemini AI modules:
  - `geminiClient.js`: Key pool loading (`.env` + DB), round-robin rotation, 60s cooldown, JSON calls.
  - `apiKeyHealth.js`: Pool status and live key health checks.
  - `resumeParser.js`: Resume JSON extraction + keyword fallback.
  - `questionGenerator.js`: Interview questions, MCQ quiz, follow-ups, and DB fallback (`Question` model).
  - `answerEvaluator.js`: XML-isolated 4-pillar rubric grading + keyword fallback.
- **`services/emailService.js`**: Nodemailer / Brevo OTP and diagnostic email delivery.
- **`middleware/`**: JWT auth (`requireAuth`, `optionalAuth`), role/block guards, Zod validation, and error handling.
- **`utils/`**: `aiSecurity.js`, `authHelpers.js`, `score.js`, `settings.js`, `text.js`, `token.js`, `asyncHandler.js`.
- **`seed.js`**: Database seeder for fallback questions (and optional env-configured admin).

## How Requests Flow

```text
Route (Zod + Auth) -> Controller (DB + Flow) -> AI Task Module (Prompt -> Gemini -> Fallback) -> JSON Response
```

Guest interview sessions are capped at 5 questions, protected by `X-Guest-Token`, excluded from admin overview metrics, and auto-removed after 24 hours via a MongoDB TTL index on `expiresAt`.

## Running Locally

```bash
cd server
npm run dev
```

Runs at `http://localhost:5050`.

## Health Check

- `GET /` -> `{ status: 'ok', service: 'mockmate-server', uptime: <seconds> }`
- `GET /api/health` -> `{ status: 'ok', service: 'mockmate-server' }`
