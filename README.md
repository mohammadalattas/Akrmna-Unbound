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

## Firestore Security Rules

Deploy `firestore.rules` to your Firebase project via the Firebase CLI before going live:

```bash
firebase deploy --only firestore:rules
```
