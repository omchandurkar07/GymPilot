# 07 — Backend Architecture

## 1. Folder Structure

```
backend/
  src/
    config/        # env loading, DB connection, cloudinary, whatsapp, jwt, constants
    models/        # Mongoose schemas (13 collections)
    controllers/   # HTTP layer: parse request → call service → send response
    routes/        # Express routers, versioned (/api/v1)
    middleware/    # auth, role, branch, validate, rateLimit, error, requestId
    services/      # business logic (the only layer that uses models)
    jobs/          # scheduled/background jobs
    utils/         # helpers: dates, money, pagination, ApiError, logger
    validators/    # request schemas per endpoint
    app.js         # builds Express app (middleware, routes)
    server.js      # connects DB, starts HTTP server and jobs
  tests/
  .env.example
  package.json
```

| Folder | Responsibility | Must NOT |
|---|---|---|
| config | Read/validate env at boot (fail fast) | Contain secrets in code |
| models | Schemas, indexes, hooks | Contain business workflows |
| controllers | Translate HTTP ⇄ service calls | Query DB directly |
| routes | Map URL+method → middleware chain → controller | Contain logic |
| middleware | Cross-cutting concerns | Business rules |
| services | Business rules, transactions, integrations | Know about `req`/`res` |
| jobs | Scheduled entry points that call services | Duplicate service logic |
| utils | Pure helpers | Hold state |
| validators | Input schemas | Hit the database |

Additional recommended service sub-structure: `services/integrations/{whatsapp,cloudinary,oauth,pdf}`.

## 2. Layered (MVC + Service) Architecture

```mermaid
flowchart LR
  R[Route] --> MW[Middleware chain] --> C[Controller] --> S[Service] --> M[Model] --> DB[(MongoDB)]
  S --> X[Integrations: WhatsApp / Cloudinary / OAuth / PDF]
  J[Job] --> S
```

"View" in MVC is the JSON response/mobile UI. Services make the code testable: unit-test services with a mocked model layer; integration-test routes end-to-end.

## 3. Middleware

Typical chain for a branch endpoint:

`requestId → helmet/cors → rateLimit → authenticate → requireRole → authorizeBranch → validate → controller → errorHandler`

| Middleware | Behavior |
|---|---|
| `authenticate` | Verify JWT signature/expiry; load user (id, role, gymId, branchId, status); reject if not `active`; attach `req.ctx = {userId, role, gymId, branchId}` |
| `requireRole(...roles)` | 403 if `ctx.role` not allowed |
| `authorizeBranch` | Resolve `:branchId` (or the branch of the resource). Manager: must equal `ctx.branchId`. Owner: branch must have `gymId === ctx.gymId`. Else 404/403. Also blocks writes on `inactive` branches where applicable |
| `validate(schema)` | Validate/sanitize body/query/params; strip unknown fields; reject `$`-prefixed keys (NoSQL injection) |
| `rateLimit` | Global + strict on `/auth/*` and message sending |
| `errorHandler` | Normalizes errors to the envelope in doc 03; logs with requestId |
| `webhookVerify` | Verifies Meta signature (`X-Hub-Signature-256`) on raw body |

Resource-by-ID routes (e.g. `/members/:id`) use a `loadScoped(Model)` helper that fetches by `{_id, gymId}` and then applies branch authorization.

## 4. Controllers, Services, Models

| Domain | Controller | Service | Model(s) |
|---|---|---|---|
| Auth | authController | authService, tokenService, oauthService | User |
| Gym/Branch | gymController, branchController | gymService, branchService | Gym, Branch |
| Managers | managerController | managerService, invitationService | User, ManagerInvitation |
| Members | memberController | memberService, mediaService | Member |
| Memberships | planController, membershipController | planService, membershipService | MembershipPlan, Membership |
| Attendance | attendanceController | attendanceService | Attendance |
| Payments | paymentController | paymentService, receiptService | Payment |
| Trainers | trainerController | trainerService | Trainer |
| Expenses | expenseController | expenseService | Expense |
| WhatsApp | notificationController, webhookController | notificationService, whatsappService | Notification |
| Reports | reportController | reportService, pdfService | (aggregations) |

## 5. Jobs

`jobs/index.js` registers: `membershipStatusJob`, `expiryReminderJob`, `paymentDueJob`, `notificationRetryJob`, `inviteExpiryJob`. Each acquires a distributed lock (e.g. a `locks` document with TTL or Redis) so multiple instances don't double-run [R]. Details: docs 03 and 13.

## 6. Configuration & Environment Variables

| Variable | Purpose |
|---|---|
| `NODE_ENV`, `PORT` | Runtime |
| `MONGODB_URI` | Database |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL` | Tokens |
| `CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET` | Media |
| `WA_PHONE_NUMBER_ID`, `WA_BUSINESS_ACCOUNT_ID`, `WA_ACCESS_TOKEN`, `WA_VERIFY_TOKEN`, `WA_APP_SECRET` | WhatsApp |
| `GOOGLE_CLIENT_IDS`, `GOOGLE_REDIRECT_URIS`, `GOOGLE_CLIENT_SECRET?` | Google ID-token audiences; redirect/secret are only needed for legacy browser code exchange |
| `FACEBOOK_APP_ID/SECRET`, `FACEBOOK_REDIRECT_URIS` | Facebook code exchange and token verification |
| `X_CLIENT_ID/SECRET?`, `X_REDIRECT_URIS` | X code exchange and authenticated profile lookup |
| `EMAIL_*` | Password reset email provider [R: need one — see Open Questions] |
| `CORS_ORIGINS` | Allow-list |

Validate with a schema at startup; never commit `.env`.

## 6.1 Logging & Observability

Structured JSON logs (pino/winston [R]); include `requestId`, `userId`, `gymId`, `branchId`; never log passwords, tokens or full phone numbers; `/health` and `/ready` endpoints.

## 7. Coding Conventions [R]

- ES modules or CommonJS — decide once; TypeScript on the backend is optional [Q] (stack specifies TypeScript for the mobile app).
- Async handlers wrapped to forward errors.
- No business logic in routes/controllers; no `req` in services.
- All money handled via `utils/money`; all dates via `utils/dates` (branch-timezone aware).
