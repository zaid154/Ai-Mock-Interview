# MockMate AI

An AI-driven technical mock interview simulator built with the MERN stack (MongoDB, Express, React, Node.js) and Google Gemini AI.

MockMate AI helps developers practice technical interviews across Frontend, Backend, Fullstack, and System Design tracks with instant AI-driven rubric feedback, speech-to-text dictation, and personal question bookmarks.

**Live Application:** [mockmate-pro.vercel.app](https://mockmate-pro.vercel.app/)  
**Live API Server:** [ai-mock-interview-qmb7.onrender.com](https://ai-mock-interview-qmb7.onrender.com/)  
**Created by Mohd Zaid:** [Portfolio](https://zaid-pro.vercel.app/) | [GitHub](https://github.com/zaid154) | [LinkedIn](https://www.linkedin.com/in/mohd-zaid-794090231/)

---

## Key Features

- **Adaptive Question Generation:** Generates domain-specific interview scenarios based on chosen roles (Frontend, Backend, MERN, System Design) and experience level.
- **Speech-to-Text Voice Dictation:** Integrated browser Web Speech recognition allows verbal responses to simulate live technical interviews.
- **Transparent Rubric Feedback:** Detailed 4-pillar rubric breakdown (Technical Accuracy, Depth & Trade-offs, Structure & Flow, Communication) with server-verified percentage scoring and model answers.
- **Resume-Tailored Practice:** Optional PDF resume upload extracts candidate tech skills to formulate targeted technical scenarios.
- **Curated Question Bookmarks:** Save tough technical questions with ideal answers for quick revision before real interviews.
- **Role-Based Admin Console:** Dedicated `/admin` console for overview metrics, user management (details modal, verify, force sign-out, block/unblock, role changes, delete), fallback question bank management, Gemini API key health checks, email delivery diagnostics, and the Guest Interview Mode toggle.
- **Guest Interview Mode:** Optional sign-in-free practice (admin-toggleable via `allowGuestInterviews`), capped at 5 questions, supports optional session-scoped PDF resume upload, isolated via `X-Guest-Token`, and auto-deleted after 24 hours by a MongoDB TTL index.
- **AI Safety & Input Hardening:** Character caps (3,000 chars per answer), Zod validation, per-user AI rate limiting, prompt-injection isolation (`systemInstruction` + nonce XML boundaries), and gibberish short-circuiting.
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
Ai-Mock-Interview/
├── client/                     # Frontend Single Page App (React 18 + Vite)
│   ├── public/                 # Static assets (logo.png, favicon.png, auth hero images)
│   ├── src/
│   │   ├── components/         # Reusable UI & domain components
│   │   │   ├── admin/          # Admin tabs (OverviewTab, UsersTab, QuestionsTab, SettingsTab, UserModal)
│   │   │   ├── bookmarks/      # Bookmark question card (BookmarkCard)
│   │   │   ├── dashboard/      # DashboardStats & PracticeForm
│   │   │   ├── interview/      # InterviewHeader & AnswerEditor
│   │   │   ├── profile/        # ProfileOverview, ProfileEdit, ProfileSecurity
│   │   │   ├── AdminRoute.jsx  # Role guard for /admin routes
│   │   │   └── ProtectedRoute.jsx
│   │   ├── context/            # AuthContext (user session, login, logout, OTP completion)
│   │   ├── lib/                # Client utilities (api.js, text.js)
│   │   ├── pages/              # Landing, Login, Register, OtpVerify, ForgotPassword, Dashboard, Practice, Interview, Results, Bookmarks, Profile, Admin
│   │   ├── App.jsx             # Routing switch
│   │   ├── index.css           # Base styles, shared @layer components (.card, .input, .btn-*), and code block styles
│   │   └── main.jsx            # Application mount entry point
│   ├── index.html              # Vite HTML template
│   ├── package.json            # Frontend scripts & dependencies
│   └── vite.config.js          # Vite configuration
│
├── server/                     # Backend REST API (Node.js + Express)
│   ├── src/
│   │   ├── config/             # Database connection (db.js) & env loader (env.js)
│   │   ├── controllers/        # Business logic (auth, interview, bookmark, admin)
│   │   ├── middleware/         # JWT auth, role/block checks, Zod validation, error handling
│   │   ├── models/             # Mongoose schemas (User, Interview, Question, Bookmark, Resume, Setting)
│   │   ├── routes/             # Express routes (auth, interviews, bookmarks, admin)
│   │   ├── services/           # Gemini AI integration & email delivery service
│   │   ├── utils/              # AI security, authHelpers (OTP/password), settings, text, and token helpers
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
| `POST` | `/api/auth/register` | Register new account & trigger email OTP | No |
| `POST` | `/api/auth/login` | Authenticate user & issue JWT | No |
| `POST` | `/api/auth/verify-otp` | Verify email confirmation code | No |
| `POST` | `/api/auth/forgot-password` | Request password reset code | No |
| `GET` | `/api/auth/verification-settings` | Fetch public auth & guest-mode toggles | No |
| `GET` | `/api/auth/me` | Fetch currently authenticated user | Yes (Bearer/Cookie) |
| `PATCH` | `/api/auth/profile` | Update user name, bio, or avatar | Yes (Bearer/Cookie) |
| `GET` | `/api/interviews` | List user sessions & real rubric averages | Yes (Bearer/Cookie) |
| `POST` | `/api/interviews` | Start interview session (Gemini or fallback bank) | Optional (Guest capped at 5 Qs) |
| `GET` | `/api/interviews/:id` | Get interview session details & score metadata | Bearer/Cookie or `X-Guest-Token` |
| `POST` | `/api/interviews/:id/probe` | Generate follow-up probe (AI rate limited) | Bearer/Cookie or `X-Guest-Token` |
| `POST` | `/api/interviews/:id/submit` | Submit answers for rubric scoring (AI rate limited) | Bearer/Cookie or `X-Guest-Token` |
| `PATCH` | `/api/interviews/:id/notes` | Save per-question or session scratchpad notes | Bearer/Cookie or `X-Guest-Token` |
| `GET` | `/api/bookmarks` | Retrieve saved practice questions | Yes (Bearer/Cookie) |
| `POST` | `/api/bookmarks/toggle` | Save or remove a question bookmark | Yes (Bearer/Cookie) |
| `DELETE` | `/api/bookmarks/:id` | Remove question bookmark | Yes (Bearer/Cookie) |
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
| `POST/DELETE` | `/api/admin/api-keys` | Manage & health-check DB Gemini API keys | Yes (Admin) |
| `POST` | `/api/admin/email/test` | Send live email delivery diagnostic test | Yes (Admin) |

---

## License

This project is licensed under the MIT License.
