# GymPilot Backend

Express API with owner and manager email/password authentication, owner-managed branches, pending manager access requests, JWT access tokens, and rotating hashed refresh tokens.

## Run locally

```powershell
Copy-Item .env.example .env
npm install
npm run dev
```

Set `MONGODB_URI` in `.env` to your MongoDB connection string. In development the API can start without MongoDB so its liveness endpoint remains available, but `/ready` returns `503` until the database connects. Production startup requires a database connection.

## Add local demo records

With MongoDB running locally, run:

```powershell
npm run seed:demo
```

The script seeds the `gympilot` database with one demo gym, three branches, managers, members, monthly plans, memberships, payments, attendance, trainers, and expenses. It is safe to rerun: existing demo IDs are left unchanged. It refuses to seed a non-local MongoDB unless `ALLOW_REMOTE_DEMO_SEED=true` is explicitly set. Demo users have no password and WhatsApp consent is `unknown`.

- `GET http://localhost:3000/health` — process liveness
- `GET http://localhost:3000/ready` — database readiness
- `GET http://localhost:3000/api/v1` — API identity

Run the API tests with `npm test`.

## Authentication and access endpoints

- `POST /api/v1/auth/register/owner` — create an owner and gym.
- `POST /api/v1/auth/register/manager` — request access to a branch; account starts pending.
- `POST /api/v1/auth/login` — email/password login; pending managers see only their approval status.
- `POST /api/v1/auth/google` — verify a native Google ID token, then sign in an existing account or return a registration ticket.
- `POST /api/v1/auth/social/:provider` — verify a Google, Facebook, or X authorization code.
- `POST /api/v1/auth/social/register` — complete owner/manager setup after social sign-in.
- `POST /api/v1/auth/refresh` — rotate the refresh token.
- `POST /api/v1/auth/logout` — revoke a refresh token.
- `GET /api/v1/auth/me` — current authenticated user and gym.
- `GET|POST /api/v1/owner/branches` — list/create branches for the authenticated owner.
- `GET /api/v1/owner/manager-requests` — list pending access requests.
- `POST /api/v1/owner/manager-requests/:requestId` — approve or reject a request (`decision`).
- `GET /api/v1/manager/assigned-branch` — active manager's assigned branch only.
- `POST /api/v1/auth/forgot-password` and `/reset-password` — one-time email reset code flow.

Set a private `JWT_ACCESS_SECRET` of at least 32 characters in `.env`; never reuse the example value in production. Password recovery requires SMTP settings from `.env.example`.

Android Google sign-in uses the native Google account picker and `POST /api/v1/auth/google`. Set the existing Google Web client ID in `GOOGLE_CLIENT_IDS` (backend) and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (mobile); the backend verifies the ID-token signature, audience, issuer, expiry, and verified email using Google's auth library. Android package/SHA-1 registration is done in Google Cloud Console; this flow has no redirect URI and needs no Google client secret. Facebook and X continue to use OAuth authorization codes and PKCE; keep their provider secrets on the backend only. A new social user completes the same role-specific gym/branch profile as email signup, and manager accounts remain pending until owner approval. Native sign-in requires a custom Expo development build; Expo Go cannot load the native module.
