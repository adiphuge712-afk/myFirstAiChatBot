# My First AI Chatbot (frontend)

React 19 + Vite chat UI for the Spring AI backend in `../MyFistChatBotBackend-main`.

## Features

- Dark, responsive chat UI with a typing indicator, auto-scroll and Enter-to-send.
- **Guests** can send 20 free prompts. When they are used up (or the server's per-IP cap is hit) the app redirects to
  the sign-up page. The header shows how many prompts are left.
- **Email verification:** signing up shows "Check your email"; the emailed link opens `/verify-email?token=...`, which
  verifies the account and signs the user in. Unverified users who try to log in get a "resend the email" button.
- **Forgot password** (`/forgot-password`): enter your email, get a 6-digit code, then choose a new password.
- **Sign up / log in** page. Signed-in users get their saved history, a daily prompt quota, and file attachments
  (`.pdf`, `.docx` and text-based files, up to 10 MB; the paperclip button is disabled for guests).
- **Session-only storage:** the login token and the guest chat are kept in `sessionStorage`, so closing the tab
  clears the guest chat and logs the user out. Signed-in history is loaded from the server on login.
- A failed reply still uses up a prompt (the server counts every accepted prompt), and the counter reflects that.

## Requirements

Node.js 20+ and the backend running (default http://localhost:4545).

## Setup

```bash
npm install
cp .env.example .env     # sets VITE_API_URL (default http://localhost:4545)
npm run dev              # http://localhost:5173
```

`.env` is git-ignored. The backend must allow this origin (`CORS_ALLOWED_ORIGINS`, default `http://localhost:5173`).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | start the dev server |
| `npm run build` | production build into `dist/` |
| `npm run preview` | serve the production build locally |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests |

## Structure

```
src/
  api/chatApi.js          axios client (adds the bearer token, normalises errors) + authApi / chatApi
  context/                AuthProvider, authContext, useAuth: login state kept in sessionStorage
  hooks/useChat.js        chat state and rules: guest limit, history loading, file attach, error handling
  storage/sessionStore.js safe sessionStorage wrapper + guest id
  pages/                  AuthPage (sign up / log in), VerifyEmailPage, ForgotPasswordPage
  Components/             Home (composes the screen), MessageList, ChatInput, styles
```

Logic lives in `useChat` and `api/`, so the components stay small and the hook can be tested with a fake API.

## Production

`npm run build` outputs static files to `dist/`. The API address is compiled in at build time, so build with the
real one:

```bash
docker build --build-arg VITE_API_URL=https://api.example.com -t chatbot-frontend .
docker run -p 8080:80 chatbot-frontend
```

The image serves `dist/` with nginx (`nginx.conf`): client routes such as `/auth` fall back to `index.html`, hashed
assets are cached for a year, and basic security headers are set. Put it behind HTTPS, and add `https://your-frontend`
to the backend's `CORS_ALLOWED_ORIGINS`. Without Docker, any static host works as long as it rewrites unknown paths
to `index.html`.

## Tests

`npm test` runs `src/hooks/useChat.test.js` (guest limits and redirect, sessionStorage persistence, history loading,
file attach, daily-limit and failed-reply behaviour) and `src/pages/authPages.test.jsx` (check-your-email step, single-use
verification link, resend, forgot-password flow).
