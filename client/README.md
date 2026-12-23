# MockMate AI — Frontend Client

The frontend client for MockMate AI is a Single Page Application built with React 18, Vite, and React Router v6.

## File Structure

- **`src/utils/`**:
  - `api.js` — Axios client with JWT + `X-Guest-Token` interceptors and `apiError` helper.
  - `text.js` — Prompt formatting helpers (`formatGeneratedText`, `normalizePrompt`).
- **`src/data/`**: Static track presets (`practiceTracks.js` — Frontend, Backend, Product, Data, Fullstack, System Design).
- **`src/context/`**: `AuthContext.jsx` (user session, login/logout, auth settings).
- **`src/components/`**: Reusable UI components (`admin/`, `dashboard/`, `interview/`, `profile/`, `ProtectedRoute.jsx`, `AdminRoute.jsx`, `Navbar.jsx`, `Footer.jsx`, `ScoreChart.jsx`, `AnswerReview.jsx`).
- **`src/pages/`**: Route-level views (`Landing`, `Login`, `Register`, `OtpVerify`, `ForgotPassword`, `Dashboard`, `Practice`, `Interview`, `Results`, `Profile`, `Admin`).

## How Data Flows

```text
Page / Component -> src/utils/api.js (Axios + Auth/Guest Headers) -> Server API -> UI State
```

## Running Locally

```bash
cd client
npm run dev
```

Runs at `http://localhost:5174`.
