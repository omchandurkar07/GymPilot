# 11 — Authentication & Security

## 1. Authentication Model

| Element | Design |
|---|---|
| Password hashing | bcrypt (cost ≥ 12) or argon2id [R]; per-user salt built in; never log or return hashes |
| Password policy | ≥ 8 chars with upper, lower, digit; reject common/breached passwords [R] |
| Access token | JWT, HS256 (or RS256), TTL ~15 min; claims: `sub`, `role`, `gymId`, `branchId?`, `iat`, `exp`, `jti` |
| Refresh token | Opaque random 256-bit string; **stored hashed** in `users.refreshTokens`; TTL ~30 days; **rotated on every use** |
| Reuse detection | Presenting an already-rotated refresh token revokes the whole `familyId` and forces re-login |
| Revocation | Logout, logout-all, password change/reset, manager removal/suspension, owner "revoke device" |
| Account state check | Business APIs require `users.status === 'active'`; pending managers can only read their own approval status. Active managers are scoped to their assigned `branchId`. |
| Lockout | 5 failed logins → temporary lock (15 min) + rate limiting per IP/account |

### Social login (provider app setup required)

1. Android Google sign-in uses the native account picker and sends only the Google ID token to `POST /auth/google`. Facebook and X use OAuth authorization-code flow with PKCE at `POST /auth/social/:provider`.
2. The backend verifies Google ID-token signature, audience, issuer, expiry, and verified email with Google's auth library; Facebook access tokens are checked with Graph `debug_token`; X identities are read from the authenticated user's profile endpoint. Client-supplied email, roles, and provider IDs are never trusted.
3. Persisted social identities are unique by `(provider, providerId)`. A matching verified provider email can link to an existing GymPilot account; otherwise a new user must complete role-specific profile fields.
4. The temporary registration ticket is signed, audience-restricted, and expires after 10 minutes. No user session or business access is issued until profile completion; manager accounts remain pending until owner approval.
5. X does not return an email in the profile response, so the completion screen asks for a contact email. Facebook may also omit one.

Native Google sign-in has no redirect URI. Its Android OAuth client must match package `com.gympilot.app` and the signing key SHA-1 for each development/release build; the Web client ID is configured as the backend ID-token audience. Facebook/X callback schemes require a custom Expo development build; Expo Go cannot complete these OAuth redirects. App secrets stay in backend environment variables only.

## 2. Authorization

### Role-based access control

| Resource | Owner | Manager |
|---|---|---|
| Gym settings, branches (write) | ✅ | ❌ |
| Manager invitations/approval | ✅ | ❌ |
| Branch data (members, payments, ...) | all own-gym branches | own branch only |
| Consolidated reports | ✅ | ❌ |

### Branch-level authorization

Implemented in middleware `authorizeBranch` and re-asserted in services/queries (defence in depth). Full rules in doc 05 §4. Out-of-scope IDs return **404**.

### Manager onboarding safety

- Manager signup alone yields `status: pending` and **no gymId/branchId** until an owner approves or an owner-issued invitation is redeemed.
- Invitation codes: random 128-bit, stored hashed, single-use, expiring, bound to a branch (and optionally email/phone).
- The public `gymCode` only *identifies where to send a request*; it grants nothing.
- Owner approval reserves the branch's manager slot before activating the manager, and compensates on failure. Audit logging is not wired yet.

The current app implements manager access requests and owner approve/reject actions. Password reset uses a hashed, expiring one-time code and requires SMTP configuration.

## 3. Multi-Tenant Isolation

- Tenant keys from token/DB, never from request payloads.
- Repository helpers require tenant context; Mongoose plugin rejects queries lacking `gymId` [R].
- Aggregations start with tenant `$match`.
- Automated cross-tenant tests (doc 14) must pass in CI.
- Cloudinary assets in per-gym folders (`gympilot/{gymId}/members/...`); URLs are unguessable but not secret — treat member photos as personal data (use signed/private delivery type [R] if sensitivity requires).

## 4. API Hardening

| Control | Detail |
|---|---|
| Rate limiting | Global (e.g. 100 req/min/IP); strict on `/auth/*` (e.g. 10/min), password reset, WhatsApp sends |
| Input validation | Schema validation on all inputs; whitelist fields (no mass assignment); size limits (JSON 100 KB; uploads 5 MB) |
| NoSQL injection | Reject keys starting with `$` or containing `.` in user input; cast types strictly; never pass raw objects into `find`; use `express-mongo-sanitize` or validators |
| Output safety | Select only needed fields; `passwordHash`/tokens `select:false` |
| Security headers | `helmet` |
| CORS | Explicit allow-list (needed only for any web admin/dev tools; native apps unaffected) |
| HTTPS | TLS everywhere; HSTS; redirect HTTP→HTTPS at the proxy; certificate pinning optional [F] |
| Uploads | Validate MIME by content, re-encode images, strip EXIF, random filenames |
| Pagination caps | Max `limit=100` |
| Idempotency | `Idempotency-Key` for payments/messages |
| Errors | Generic messages; no stack traces; same response for "email not found" in password reset |

## 5. Secrets & Environment Variables

- Secrets only in environment/secret manager; `.env` git-ignored; `.env.example` has placeholders.
- Separate secrets per environment; rotate on staff change/leak.
- Mobile app contains **no secrets** (only public API URL and public OAuth client IDs).
- WhatsApp access token: use a long-lived **system user token** stored server-side only.

## 6. Sensitive Data & Privacy

| Data | Treatment |
|---|---|
| Member phone/email/DOB/photo | Personal data; minimize collection; limit to authorized scope; mask phone in logs |
| Payments | No card numbers/CVV ever stored — only method and a reference/last-4 if desired |
| Tokens | Hashed at rest |
| Consent | WhatsApp opt-in stored with timestamp and source |
| Erasure | Owner can archive/anonymize a member on request (anonymize keeps financial totals) [Q14]; mind India's DPDP Act obligations [R: legal review] |

## 7. Audit Logs [Recommended]

Immutable records (`auditLogs`, not in the confirmed 13 collections) for: login success/failure, manager approve/reject/remove, branch (de)activation, member archive, refund, expense edit/delete, attendance deletion, settings changes, report exports. Fields: actorId, role, gymId, branchId, action, entity, entityId, before/after summary, IP, userAgent, timestamp. Owner-viewable; retained ≥ 1 year.

## 8. Backup & Recovery

MongoDB Atlas continuous backup / point-in-time recovery for production; daily snapshots retained 30 days; encrypted at rest; quarterly restore test; documented RPO (≤ 15 min) / RTO (≤ 4 h) targets [R]. Cloudinary assets: enable backup/versioning or keep originals policy.

## 9. WhatsApp Webhook Security

- GET verification with `WA_VERIFY_TOKEN`.
- POST: verify `X-Hub-Signature-256` HMAC-SHA256 using the app secret over the **raw** body with constant-time compare; reject otherwise.
- Respond 200 quickly; process asynchronously; idempotent on `waMessageId` + status.
- Do not trust webhook phone numbers without matching to stored `notifications`.

## 10. Risk Register

| Risk | Impact | Mitigation |
|---|---|---|
| Manager accesses other branch | Data leak | Branch middleware + scoped queries + tests; 404 for foreign IDs |
| Stolen device/token | Account misuse | Short access TTL, SecureStore, revocation, optional biometric lock |
| Refresh token theft | Persistent access | Rotation + reuse detection |
| Weak passwords / credential stuffing | Account takeover | Policy, lockout, rate limit, breached-password check |
| OAuth token forgery | Fake login | Server-side provider verification |
| NoSQL injection | Data exfiltration | Sanitization, strict validators |
| Duplicate/forged webhook | Wrong statuses | Signature verification, idempotency |
| WhatsApp spam complaints | Number quality drop/ban | Opt-in only, approved templates, rate caps, opt-out handling |
| Financial tampering | Fraud | Append-only ledger, refunds audited, role limits [Q: owner-only refunds] |
| Secret leakage in Git | Full compromise | `.gitignore`, secret scanning, push protection, rotation |
| Data loss | Business impact | Backups, tested restores |
| Insider misuse | Privacy breach | Audit logs, least privilege, suspension flow |
| Dependency vulnerabilities | Exploits | `npm audit`, Dependabot, lockfiles |

## 11. Security Checklist Before Release

- [ ] Cross-tenant and cross-branch tests pass.
- [ ] All secrets from env; none in repo history.
- [ ] Rate limits enabled; lockout verified.
- [ ] Webhook signature rejection tested.
- [ ] Production CORS/HTTPS/HSTS verified.
- [ ] Backups restore-tested.
- [ ] Dependency audit clean of high/critical.
- [ ] Privacy policy and data-deletion process ready (also required by app stores).
