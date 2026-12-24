# MockMate AI

An AI-driven technical mock interview simulator built with the MERN stack (MongoDB, Express, React, Node.js) and Google Gemini AI.

MockMate AI helps developers practice technical interviews across Frontend, Backend, Fullstack, and System Design tracks with instant AI-driven rubric feedback, speech-to-text dictation, and personal question bookmarks.

**Live Application:** [mockmate-pro.vercel.app](https://mockmate-pro.vercel.app/)  
**Live API Server:** [ai-mock-interview-qmb7.onrender.com](https://ai-mock-interview-qmb7.onrender.com/)  
**Created by Mohd Zaid:** [Portfolio](https://zaid-pro.vercel.app/) | [GitHub](https://github.com/zaid154) | [LinkedIn](https://www.linkedin.com/in/mohd-zaid-794090231/)

---

## Key Features

- **Adaptive Question Generation:** Generates domain-specific interview scenarios based on chosen tracks (**Frontend**, **Backend**, **Product**, **Data**, Fullstack, System Design) and experience level.
- **Speech-to-Text Voice Dictation & Code Input:** Integrated browser Web Speech recognition and code-formatted prompts/answers for live technical interviews.
- **Transparent Rubric Feedback & PDF Scorecards:** 4-pillar rubric breakdown (Technical Accuracy, Depth & Trade-offs, Structure & Flow, Communication) with server-verified scoring, model answers, and print-ready PDF export.
- **Resume-Tailored Practice:** Optional PDF resume upload (`Multer` + `unpdf`) extracts candidate tech skills to formulate targeted technical scenarios.
- **Role-Based Admin Console:** Dedicated `/admin` console for overview metrics, user management (details modal, verify, force sign-out, block/unblock, role changes, delete), fallback question bank management, Gemini API key health checks, email delivery diagnostics, and Guest Interview Mode toggle.
- **Guest Interview Mode:** Optional sign-in-free practice (admin-toggleable via `allowGuestInterviews`), capped at 5 questions, isolated via `X-Guest-Token`, and auto-deleted after 24 hours by a MongoDB TTL index.
- **AI Safety & Input Hardening:** Character caps (3,000 chars per answer), Zod validation, per-user AI rate limiting, JSON-serialized prompt isolation (`systemInstruction`), and gibberish short-circuiting.
- **Clean White & Royal Blue Interface:** Responsive, lightweight Tailwind CSS interface.

---

## Tech Stack

### Frontend
- **React 18** (Vite bundler)
- **React Router v6** for client routing and route protection
- **Recharts** for performance metric visualizations
- **Lucide React** for icons
- **Axios** with JWT authorization interceptors

### Backend
- **Node.js & Express**
- **MongoDB & Mongoose**
- **Google Gemini API** (`@google/generative-ai`)
- **JSON Web Tokens (JWT)** & **Bcrypt.js** for authentication
- **Nodemailer / Brevo API** for email verification
- **Helmet, Rate Limiting & Mongo Sanitize** for API security

---

## Repository Structure

```text
MockMate-AI/
├── client/                     # Frontend Single Page App (React 18 + Vite)
│   ├── public/                 # Static assets (logo.png, favicon.png, auth hero images)
│   ├── src/
│   │   ├── components/         # Reusable UI & domain components
│   │   │   ├── admin/          # OverviewTab, UsersTab, QuestionsTab, SettingsTab, UserModal
│   │   │   ├── dashboard/      # DashboardStats & PracticeForm
│   │   │   ├── interview/      # InterviewHeader & AnswerEditor
│   │   │   ├── profile/        # ProfileOverview, ProfileEdit, ProfileSecurity
│   │   │   ├── AdminRoute.jsx  # Role guard for /admin routes
│   │   │   └── ProtectedRoute.jsx
│   │   ├── context/            # AuthContext (user session, login, logout, OTP completion)
│   │   ├── data/               # Static presets (practiceTracks.js)
│   │   ├── utils/              # Axios client + error helper (api.js) & text utils (text.js)
│   │   ├── pages/              # Landing, Login, Register, OtpVerify, ForgotPassword, Dashboard, Practice, Interview, Results, Profile, Admin
│   │   ├── App.jsx             # Routing switch
│   │   ├── index.css           # Tailwind base styles & shared component classes
│   │   └── main.jsx            # Application mount entry point
│   ├── index.html              # Vite HTML template
│   ├── package.json            # Frontend scripts & dependencies
│   ├── vercel.json             # Vercel SPA routing & API proxy config
│   └── vite.config.js          # Vite configuration
│
├── server/                     # Backend REST API (Node.js + Express)
│   ├── src/
│   │   ├── config/             # Database connection (db.js) & env loader (env.js)
│   │   ├── controllers/        # Request handlers (authController, resumeController, interviewController, adminController)
│   │   ├── middleware/         # JWT auth, role/block checks, Zod validation, error handling
│   │   ├── models/             # Mongoose schemas (User, Interview, Question, Resume, Setting)
│   │   ├── routes/             # Express routes (authRoutes, interviewRoutes, adminRoutes)
│   │   ├── services/
│   │   │   ├── ai/             # Task-split Gemini AI modules:
│   │   │   │   ├── geminiClient.js       # Key pool loading, round-robin rotation, 60s cooldown, JSON calls
│   │   │   │   ├── apiKeyHealth.js       # Key pool status & health-check tests
│   │   │   │   ├── resumeParser.js       # Resume JSON extraction + keyword fallback
│   │   │   │   ├── questionGenerator.js  # Interview questions, MCQ quiz, follow-ups & DB fallback
│   │   │   │   └── answerEvaluator.js    # JSON-isolated rubric grading + keyword fallback
│   │   │   └── emailService.js # Nodemailer / Brevo email delivery
│   │   ├── utils/              # aiSecurity.js, authHelpers.js, score.js, settings.js, text.js, token.js
│   │   ├── app.js              # Express app setup & route mounting
│   │   ├── server.js           # Server entry point & HTTP listener
│   │   └── seed.js             # Database seeder (questions + env-configured admin)
│   └── package.json            # Backend scripts & dependencies
│
├── .env.example                # Unified environment variables template
├── dev.js                      # Dual dev server launcher (Node native)
├── package.json                # Monorepo orchestrator scripts
└── README.md                   # Project documentation
```

---

## How It Works (End-to-End Flow)

1. **Resume Upload & Parsing:**
   - User uploads a PDF on `Practice.jsx` → `api.post('/interviews/resume', formData)` (`client/src/utils/api.js`) sends it to `POST /api/interviews/resume`.
   - `resumeController.js` hashes the buffer (`sha256`), extracts text with `unpdf`, and calls `resumeParser.extractResumeContext(text)` (Gemini JSON or keyword fallback).
   - Structured context is saved in MongoDB (`Resume` + `User.activeResume`) for signed-in users, or returned directly for guest sessions.
2. **Session Start & Question Generation:**
   - `Practice.jsx` calls `api.post('/interviews', payload)` → `POST /api/interviews`.
   - `interviewController.js` loads the active resume context and calls `questionGenerator.js` (`generateQuestions`, `generateQuiz`, or `getFastQuestions` from MongoDB `Question` bank).
   - A new `Interview` document is created in MongoDB (`status: 'in_progress'`).
3. **Live Interview & Follow-Up Probes:**
   - `Interview.jsx` lets the user type or dictate answers. Requesting a follow-up calls `api.post('/interviews/:id/probe', ...)` → `questionGenerator.generateFollowUpProbe()`.
4. **Submission & Rubric Grading:**
   - Submitting calls `api.post('/interviews/:id/submit', ...)` → `POST /api/interviews/:id/submit`.
   - `answerEvaluator.evaluateInterview()` sanitizes answers, passes them as serialized JSON data (`JSON.stringify`) separated from `systemInstruction`, and grades them via Gemini on the 4-pillar rubric (falling back to keyword scoring if AI is unavailable).
   - Scores, feedback, and model answers are saved in the `Interview` document and rendered on `Results.jsx`.

---

## Local Development Setup

### Prerequisites
- **Node.js** (v18 or higher)
- **MongoDB** running locally or a MongoDB Atlas connection string
- **Google Gemini API Key** (free tier available at [Google AI Studio](https://aistudio.google.com/))

### 1. Clone & Configure Environment

```bash
git clone https://github.com/zaid154/Ai-Mock-Interview.git
cd Ai-Mock-Interview

# Copy environment template
cp .env.example .env
```

Fill in `.env`:
```env
PORT=5050
CLIENT_URL=http://localhost:5174
MONGODB_URI=mongodb://localhost:27017/mockmate
JWT_SECRET=your_jwt_secret_key_here
GEMINI_API_KEY=your_gemini_api_key_here
```

*(In production, `CLIENT_URL` and `JWT_SECRET` are strictly required. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env` if you want `npm run seed` to create an admin account.)*

### 2. Install Dependencies

```bash
npm run setup
```

### 3. Seed Initial Questions (Optional)

```bash
npm run seed
```

### 4. Start Development Servers

```bash
npm run dev
```

- **Frontend:** [http://localhost:5174](http://localhost:5174)
- **Backend API:** [http://localhost:5050](http://localhost:5050)

---

## API Endpoints Summary

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/` | API health check & uptime | No |
| `GET` | `/api/health` | Health check endpoint | No |
| `POST` | `/api/auth/register` | Register pending user & trigger email OTP | No |
| `POST` | `/api/auth/verify-otp` | Verify email confirmation code & sign in | No |
| `POST` | `/api/auth/complete-registration` | Finish signup without OTP when verification is optional | No |
| `POST` | `/api/auth/resend-otp` | Resend 6-digit verification OTP | No |
| `POST` | `/api/auth/login` | Authenticate user & issue JWT | No |
| `POST` | `/api/auth/forgot-password` | Request password reset OTP code | No |
| `POST` | `/api/auth/reset-password` | Verify reset OTP (max 5 attempts) & update password | No |
| `POST` | `/api/auth/logout` | Clear auth cookie | No |
| `GET` | `/api/auth/verification-settings` | Fetch public auth & guest-mode toggles | No |
| `GET` | `/api/auth/me` | Fetch currently authenticated user | Yes (Bearer/Cookie) |
| `PATCH` | `/api/auth/profile` | Update user name, bio, avatar, or theme | Yes (Bearer/Cookie) |
| `POST` | `/api/auth/change-password` | Update password & increment `tokenVersion` | Yes (Bearer/Cookie) |
| `POST/GET/DELETE` | `/api/interviews/resume` | Upload/parse PDF resume (`Optional Auth`), get or remove active resume (`Auth`) | Mixed |
| `GET` | `/api/interviews` | List user sessions & real rubric averages | Yes (Bearer/Cookie) |
| `POST` | `/api/interviews` | Start interview session (Gemini or fallback bank) | Optional (Guest capped at 5 Qs) |
| `GET` | `/api/interviews/:id` | Get interview session details & score metadata | Bearer/Cookie or `X-Guest-Token` |
| `DELETE` | `/api/interviews/:id` | Delete an interview session | Bearer/Cookie or `X-Guest-Token` |
| `POST` | `/api/interviews/:id/probe` | Generate follow-up probe (AI rate limited) | Bearer/Cookie or `X-Guest-Token` |
| `POST` | `/api/interviews/:id/submit` | Submit answers for rubric scoring (AI rate limited) | Bearer/Cookie or `X-Guest-Token` |
| `PATCH` | `/api/interviews/:id/notes` | Save per-question or session scratchpad notes | Bearer/Cookie or `X-Guest-Token` |
| `GET` | `/api/admin/overview` | Platform summary metrics (excludes guest sessions) | Yes (Admin) |
| `GET` | `/api/admin/users` | Search/filter users (role, status) | Yes (Admin) |
| `GET` | `/api/admin/users/:id` | User details, stats & recent interviews | Yes (Admin) |
| `PATCH` | `/api/admin/users/:id/role` | Promote or demote user role | Yes (Admin) |
| `PATCH` | `/api/admin/users/:id/verify` | Toggle user email verification status | Yes (Admin) |
| `PATCH` | `/api/admin/users/:id/block` | Block/unblock account (revokes active sessions) | Yes (Admin) |
| `POST` | `/api/admin/users/:id/sign-out` | Force revoke user active JWT sessions | Yes (Admin) |
| `DELETE` | `/api/admin/users/:id` | Delete user and cascade-clean records | Yes (Admin) |
| `GET/POST/DELETE` | `/api/admin/questions` | Manage offline fallback question bank | Yes (Admin) |
| `GET/PATCH` | `/api/admin/settings` | Guest mode toggle, verification policy & service status | Yes (Admin) |
| `POST/DELETE` | `/api/admin/api-keys` | Add/remove DB Gemini API keys | Yes (Admin) |
| `POST` | `/api/admin/api-keys/test` | Health-check DB & env Gemini API keys | Yes (Admin) |
| `POST` | `/api/admin/email/test` | Send live email delivery diagnostic test | Yes (Admin) |

---

## License

This project is licensed under the MIT License.
