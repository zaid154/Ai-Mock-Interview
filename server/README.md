# MockMate AI — Backend REST API

The backend server for MockMate AI is an Express application built with Node.js and MongoDB (via Mongoose).

## Architecture

- **`config/`**: Database connection (`db.js`) and environment loader (`env.js`).
- **`models/`**: Mongoose schemas (`User`, `Interview`, `Question`, `Bookmark`, `Resume`, `Setting`).
- **`routes/`**: Express routes (`auth`, `interviews`, `bookmarks`, `admin`).
- **`controllers/`**: Business logic controllers.
- **`services/`**: Google Gemini AI integration and email delivery service.
- **`middleware/`**: JWT auth (`requireAuth`, `optionalAuth`), role/suspension guards, Zod validation, and error handling.
- **`utils/`**: AI security (`aiSecurity.js`), token, OTP, settings (including `allowGuestInterviews`), and text utilities.
- **`seed.js`**: Database seeder for fallback questions (and optional env-configured admin).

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
