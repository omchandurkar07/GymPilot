# 03 — System Architecture

## 1. Overview

GymPilot uses a classic **client–server architecture**. A React Native (Expo) client talks over HTTPS to a stateless Node.js/Express REST API. The API is the only component allowed to touch MongoDB, Cloudinary and the WhatsApp Cloud API.

```mermaid
flowchart TB
  subgraph Client
    APP[React Native + Expo App<br/>TypeScript]
  end
  subgraph Backend[Backend - Node.js / Express]
    MW[Middleware<br/>auth, role, branch, validation, rate limit]
    CTRL[Controllers]
    SVC[Services]
    MOD[Mongoose Models]
    JOBS[Job Scheduler]
    PDF[PDF Report Service]
  end
  DB[(MongoDB)]
  CLD[Cloudinary]
  WA[WhatsApp Business Cloud API]
  OAUTH[Google / Facebook / X OAuth]

  APP -- REST + JWT over HTTPS --> MW --> CTRL --> SVC --> MOD --> DB
  SVC --> CLD
  SVC --> WA
  WA -- delivery webhooks --> MW
  APP -- provider login --> OAUTH
  SVC -- verify provider token --> OAUTH
  JOBS --> SVC
  SVC --> PDF
```

## 2. Component Responsibilities

| Component | Responsibility | Talks to |
|---|---|---|
| React Native app | UI, navigation, form validation, token storage, API calls | Express API only (plus OAuth provider SDKs, Cloudinary via signed upload if chosen) |
| Expo | Build tooling, native modules (secure store, image picker), OTA updates | — |
| Express API | Routing, auth, authorization, validation, business logic | MongoDB, Cloudinary, WhatsApp, OAuth |
| MongoDB + Mongoose | Persistence, schemas, indexes | API only |
| JWT | Stateless identity: `sub`, `role`, `gymId`, `branchId` | API |
| Cloudinary | Member/trainer photos, gym logos | API (signing/uploading) |
| WhatsApp Cloud API | Outbound templated messages; inbound status webhooks | API |
| Job scheduler | Daily expiry/due scans, retry of failed messages | Services |
| PDF service | Render consolidated/branch reports | Report service |

## 3. Why the App Must Not Access MongoDB Directly

1. **Credentials**: a DB connection string inside an app binary can be extracted by anyone; MongoDB would be exposed to the internet.
2. **Authorization**: MongoDB has no concept of "this manager may only see branch X's rows". The API enforces this on every request.
3. **Validation & business rules**: renewal dates, partial payments, refunds must be computed on a trusted server, not on a tampered phone.
4. **Secrets**: WhatsApp tokens, Cloudinary API secret and JWT secret must never ship to clients.
5. **Evolvability**: the schema can change without forcing app updates.
6. **Auditing/rate limiting** are only possible at a server choke-point.

## 4. REST Communication

- Base URL: `https://api.<domain>/api/v1` [R].
- JSON bodies; `Authorization: Bearer <accessToken>`.
- Standard envelope:

```json
// success
{ "success": true, "data": { }, "meta": { "page": 1, "limit": 20, "total": 134 } }
// error
{ "success": false, "error": { "code": "BRANCH_FORBIDDEN", "message": "You do not have access to this branch.", "details": [] } }
```

- Pagination `?page=&limit=` (max 100), sorting `?sort=-createdAt`, filters as query params.
- Idempotency: payment and message-send endpoints accept an `Idempotency-Key` header [R].

## 5. Request / Response Lifecycle

```mermaid
sequenceDiagram
  participant App
  participant API as Express
  participant MW as Middleware chain
  participant S as Service
  participant DB as MongoDB
  App->>API: POST /branches/:branchId/members (JWT)
  API->>MW: rate limit → authenticate → authorize role → authorize branch → validate body
  MW-->>App: 401/403/422 if any step fails
  MW->>S: memberService.create(ctx, dto)
  S->>DB: insert with gymId + branchId from verified context
  DB-->>S: document
  S-->>API: result
  API-->>App: 201 { success, data }
```

Key principle: **`gymId` and `branchId` used in queries come from the verified token/DB record, never from the request body.** For owners, `branchId` from the URL is validated to belong to `token.gymId`.

## 6. Authentication & Authorization (summary)

- Short-lived JWT access token (e.g. 15 min) + rotating refresh token (e.g. 30 days) stored hashed server-side.
- Role middleware checks `owner|manager`; branch middleware checks tenant and branch.
- Full detail: [11](11-Authentication-and-Security.md).

## 7. Database Communication

Mongoose models in `models/`; services call models; controllers never query directly. Connection pooling via a single shared connection; transactions (MongoDB sessions, requires replica set, standard on Atlas) used for payment+membership updates and manager approval.

## 8. External Integrations

| Integration | Pattern | Failure handling |
|---|---|---|
| Cloudinary | Backend uploads (multipart → stream) or issues signed upload params | Retry once; return 502 with code `UPLOAD_FAILED`; member save not blocked by photo failure [R] |
| WhatsApp Cloud API | Outbound via Graph API; inbound webhook for statuses | Stored in `notifications`; retries w/ backoff; permanent errors flagged |
| OAuth providers | Client obtains provider token; backend **verifies** with provider before issuing GymPilot JWT | Reject unverifiable tokens |

## 9. Background Jobs

| Job | Schedule [R] | Purpose |
|---|---|---|
| `expiryReminderJob` | Daily 09:00 branch-local | Queue reminders for memberships expiring in N days / today / expired |
| `paymentDueJob` | Daily 10:00 | Queue due reminders |
| `membershipStatusJob` | Daily 00:05 | Mark `expired` / activate `upcoming` |
| `notificationRetryJob` | Every 10 min | Retry transient failures |
| `inviteExpiryJob` | Hourly | Expire stale manager invitations |

Implementation choice [R]: start with `node-cron` + a MongoDB-backed lock; move to a queue (BullMQ + Redis) when scaling beyond a single instance. Jobs must be **idempotent** and multi-instance-safe.

## 7.1 PDF Reporting

Report service gathers aggregated data → renders HTML/PDF → returns stream or stores temporarily. Generated on demand; large reports can be queued [R].

## 10. Error Handling

- Central error middleware maps errors to the envelope above.
- Error classes: `ValidationError (422)`, `AuthError (401)`, `ForbiddenError (403)`, `NotFoundError (404)`, `ConflictError (409)`, `RateLimitError (429)`, `ExternalServiceError (502)`.
- Never leak stack traces or internal IDs in production responses; log with a request ID.

## 11. Data Validation

Two layers: client forms (UX) and **server validators (authoritative)** in `validators/` (e.g. Zod/Joi [R]) plus Mongoose schema constraints as the last line of defence.

## 12. Secure Communication

HTTPS/TLS only; HSTS; CORS allow-list (web admin origins, if any; native apps are not subject to CORS); tokens in Expo SecureStore; webhook signature verification. See doc 11.

## 13. Scalability Notes [R]

- Stateless API → run N instances behind a load balancer.
- Index every `gymId + branchId` query path.
- Aggregations for reports run on indexed ranges; consider pre-computed daily summaries when volume grows.
