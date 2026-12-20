# MockMate AI — Frontend Client

The frontend client for MockMate AI is a Single Page Application built with React 18, Vite, and React Router v6.

## Architecture

- **React 18 & Vite:** Fast development HMR and optimized production builds.
- **React Router v6:** Route protection via `<ProtectedRoute>` and `<AdminRoute>`.
- **Tailwind CSS:** Clean White & Royal Blue UI with minimal base styles in `src/index.css`.
- **Recharts:** Score breakdowns and skill assessment visualizations.
- **Web Speech API:** Real-time verbal response dictation.

## Core Pages

1. `Landing.jsx` — Platform overview, live UI preview, and role tracks.
2. `Login.jsx`, `Register.jsx`, `OtpVerify.jsx`, `ForgotPassword.jsx` — Authentication and OTP flows.
3. `Dashboard.jsx` — Candidate overview, real 4-pillar rubric averages, and session history.
4. `Practice.jsx` — Practice studio configuration (supports guest mode up to 5 questions) and PDF resume upload for signed-in users.
5. `Interview.jsx` — Active interview workbench with character caps, STAR builder, timer, and voice input.
6. `Results.jsx` — Score summary (`%` + earned/max points), model solutions, bookmarking, and Markdown export.
7. `Bookmarks.jsx` — Saved questions for quick interview revision.
8. `Profile.jsx` — Candidate profile details, stats, and password management.
9. `Admin.jsx` — Role-guarded console with Overview, Users (action menu, details modal, block/revoke), Question Bank, and Settings (including the Guest Interviews toggle).

## Running Locally

```bash
cd client
npm run dev
```

Runs at `http://localhost:5174`.
