# MockMate AI — Frontend Client

The frontend client for MockMate AI is a Single Page Application built with React 18, Vite, and React Router v6.

## File Structure

- **`src/services/`**: Thin API modules matching backend domains (all HTTP calls live here, not inside UI components):
  - `authService.js` — Login, register, OTP, password reset, profile updates.
  - `resumeService.js` — PDF resume upload, active resume fetch, and removal.
  - `interviewService.js` — Start, list, fetch, submit, follow-up probe, notes, and delete sessions.
  - `bookmarkService.js` — List, toggle, and delete bookmarks.
  - `adminService.js` — Overview, users, question bank, settings, API keys, and test email.
- **`src/data/`**: Static UI presets (`practiceTracks.js`).
- **`src/context/`**: `AuthContext.jsx` (user session, login/logout, auth settings).
- **`src/lib/`**: Axios client with JWT + `X-Guest-Token` interceptors (`api.js`) and text helpers (`text.js`).
- **`src/components/`**: Reusable UI components (`admin/`, `bookmarks/`, `dashboard/`, `interview/`, `profile/`, `ProtectedRoute.jsx`, `AdminRoute.jsx`, `Navbar.jsx`, `Footer.jsx`, etc.).
- **`src/pages/`**: Route-level views (`Landing`, `Login`, `Register`, `OtpVerify`, `ForgotPassword`, `Dashboard`, `Practice`, `Interview`, `Results`, `Bookmarks`, `Profile`, `Admin`).

## How Data Flows

```text
Page / Component -> src/services/* -> src/lib/api.js (Axios + Auth/Guest Headers) -> Server API -> UI State
```

## Running Locally

```bash
cd client
npm run dev
```

Runs at `http://localhost:5174`.
