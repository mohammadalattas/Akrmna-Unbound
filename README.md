# Akrmna — Unbound Parameters

Unified global platform for Networking, Education, Technology Infrastructure, Game of Life, and Healthcare, backed by Firebase Authentication, Cloud Firestore, Google Maps, and server-side Gemini AI endpoints.

## Prerequisites

- **Node.js** `>= 22.0.0` (native TypeScript execution for `server.ts`)
- **Firebase Project** with Authentication (Google provider) and Cloud Firestore enabled
- **Google Maps JavaScript API Key** (restricted by HTTP referrer for production)
- **Gemini API Key** (server-side only)

## Environment Configuration

1. Copy `.env.example` to `.env` and fill in your values:
   - **Server-only secrets** (never expose to browsers or commit to Git):
     - `GEMINI_API_KEY`
     - `APP_URL`
   - **Client configuration** (restrict browser keys by HTTP referrer in Google Cloud Console):
     - `VITE_GOOGLE_MAPS_API_KEY`
     - `VITE_FIREBASE_API_KEY`
     - `VITE_FIREBASE_AUTH_DOMAIN`
     - `VITE_FIREBASE_PROJECT_ID`
     - `VITE_FIREBASE_STORAGE_BUCKET`
     - `VITE_FIREBASE_MESSAGING_SENDER_ID`
     - `VITE_FIREBASE_APP_ID`
     - `VITE_FIREBASE_FIRESTORE_DATABASE_ID`
     - `VITE_FIREBASE_OAUTH_CLIENT_ID`

2. Alternatively, for local Firebase config without `.env` client variables, copy `firebase-applet-config.example.json` to `firebase-applet-config.json` (both `.env` and `firebase-applet-config.json` are gitignored).

## Scripts

```bash
# Install dependencies (uses bun.lock)
bun install

# Run development server (Express + Vite middleware on port 3000)
bun run dev

# Type-check TypeScript
bun run lint

# Build client production bundle into dist/
bun run build

# Start production server (serves dist/ and /api/* on port 3000)
NODE_ENV=production npm start
```

## Automatic Publishing (GitHub Pages)

Pushing to `main` automatically runs type-checking, builds `dist/`, and publishes to GitHub Pages via `.github/workflows/ci.yml`.

1. In your GitHub repository **Settings -> Secrets and variables -> Actions**, add the `VITE_GOOGLE_MAPS_API_KEY` and `VITE_FIREBASE_*` values from `.env.example`.
2. In **Settings -> Pages**, ensure **Source** is set to **GitHub Actions** (the workflow also attempts to enable this automatically on the first push to `main`).
3. Add your `https://<username>.github.io` domain to **Firebase Console -> Authentication -> Settings -> Authorized domains** and to your Google Maps / Firebase API key HTTP referrer restrictions.

## Firestore Security Rules

Deploy `firestore.rules` to your Firebase project via the Firebase CLI before going live:

```bash
firebase deploy --only firestore:rules
```
