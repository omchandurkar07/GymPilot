# 08 — API Documentation

Base URL: `/api/v1` · Format: JSON · Auth: `Authorization: Bearer <accessToken>` unless noted.
Roles: **Public**, **Owner**, **Manager** (own branch only), **Any** (Owner or Manager, scoped). Envelope and pagination: see doc 03 §4.

## Common errors

| HTTP | code | Meaning |
|---|---|---|
| 400 | `BAD_REQUEST` | Malformed request |
| 401 | `UNAUTHENTICATED` / `TOKEN_EXPIRED` | Missing/invalid/expired token |
| 403 | `FORBIDDEN` / `BRANCH_FORBIDDEN` / `ACCOUNT_NOT_ACTIVE` | Role/branch/account state |
| 404 | `NOT_FOUND` | Missing or out-of-scope resource |
| 409 | `CONFLICT` | Duplicate or state conflict |
| 422 | `VALIDATION_ERROR` | Field errors in `details[]` |
| 429 | `RATE_LIMITED` | Too many requests |
| 500/502 | `INTERNAL` / `EXTERNAL_SERVICE_ERROR` | Server / integration failure |

Every endpoint below can also return 401/403/404/422/429 where applicable; only endpoint-specific errors are listed. Branch-scoped endpoints require the actor to be allowed to access `:branchId`; managers' `:branchId` must equal their assigned branch.

---

## 1. Auth

| Method & URL | Purpose | Auth | Body | Success | Errors |
|---|---|---|---|---|---|
| POST `/auth/register/owner` | Create owner + gym | Public | `fullName, email, phone, password, gymName, address{line1,city,state,postalCode}` | 201 `{user, gym, accessToken, refreshToken}` | 409 email exists |
| POST `/auth/register/manager` | Create pending manager access request | Public | `fullName, email, phone, password, gymName, requestedBranch` | 201 `{user(status:pending), accessRequest, tokens}` | 404 gym/branch; 409 duplicate email/assigned branch |
| POST `/auth/login` | Email+password login | Public | `email, password` | 200 `{user, accessToken, refreshToken}`; pending managers can view status only | 401 bad creds; 403 rejected/removed; 423 locked |
| POST `/auth/social/:provider` | Complete provider sign-in | Public | `clientId, code, codeVerifier, redirectUri`; `provider=google\|facebook\|x` | 200 session for linked account, or `{registrationToken, profile}` for a new account | 400 invalid provider/redirect; 401 provider rejected code; 503 provider not configured |
| POST `/auth/social/register` | Finish new social account setup | Public | `registrationToken, role, fullName, email, phone, gymName` plus owner `address{line1,city,state,postalCode}` or manager `requestedBranch` | 201 `{user, accessToken, refreshToken}`; manager remains pending | 400 expired/mismatched ticket/email; 404 gym/branch; 409 duplicate email |
| POST `/auth/refresh` | Rotate tokens | Public (refresh token) | `refreshToken` | 200 new pair | 401 invalid/reused (family revoked) |
| POST `/auth/logout` | Revoke current session | Any | `refreshToken` | 204 | — |
| POST `/auth/logout-all` | Revoke all sessions | Any | — | 204 | — |
| POST `/auth/forgot-password` | Send reset email | Public | `email` | 202 generic message | 429; 503 email service not configured |
| POST `/auth/reset-password` | Complete reset | Public | `email, token, password` | 204; revokes refresh sessions | 400 invalid/expired token |
| POST `/auth/change-password` | Change password | Any | `currentPassword, newPassword` | 200 | 401 wrong current |
| GET `/auth/me` | Current user + scope | Any | — | 200 `{user, gym, branch?}` | — |

## 2. Gym

| Method & URL | Purpose | Role | Body / Query | Success | Errors |
|---|---|---|---|---|---|
| GET `/gyms/me` | Business profile | Any | — | 200 gym | — |
| PATCH `/gyms/me` | Update profile/address | Owner | `name?, address?, logoUrl?` | 200 | — |
| PATCH `/gyms/me/settings` | Update settings | Owner | `reminderDaysBeforeExpiry?, checkOutEnabled?, trainerSalaryEnabled?, defaultTimezone?` | 200 | 422 |
| POST `/gyms/me/logo` | Upload logo | Owner | multipart `file` | 200 `{logoUrl}` | 502 upload |
| POST `/gyms/me/regenerate-code` | New `gymCode` | Owner | — | 200 | — |

## 3. Branches

| Method & URL | Purpose | Role | Body / Query | Success | Errors |
|---|---|---|---|---|---|
| POST `/owner/branches` | Create | Owner | `name, address{line1,city,state,postalCode,country}` | 201 | 409 duplicate name |
| GET `/owner/branches` | List | Owner | — | 200 | — |
| GET `/branches/:branchId` | Detail | Any | — | 200 | — |
| PATCH `/branches/:branchId` | Edit | Owner | `name?, address?, phone?, timezone?` | 200 | 409 |
| PATCH `/branches/:branchId/status` | Activate/deactivate | Owner | `status: active\|inactive` | 200 | — |
| PUT `/branches/:branchId/manager` | Assign manager | Owner | `userId` (an approved manager without a branch) | 200 | 409 branch has manager / user already assigned |
| DELETE `/branches/:branchId/manager` | Unassign manager | Owner | — | 204 | — |

## 4. Managers & Invitations

| Method & URL | Purpose | Role | Body / Query | Success | Errors |
|---|---|---|---|---|---|
| GET `/owner/manager-requests` | List pending manager access requests | Owner | — | 200 | — |
| POST `/owner/manager-requests/:id` | Approve/reject pending request | Owner | `decision: approve\|reject` | 200 | 409 branch already has a manager |
| GET `/manager/assigned-branch` | Read only the active manager's assigned branch | Manager | — | 200 | 403 until approved |

Owner invitations, manager suspension, and manager removal are planned but not implemented.

## 5. Members

| Method & URL | Purpose | Role | Body / Query | Success | Errors |
|---|---|---|---|---|---|
| POST `/branches/:branchId/members` | Register | Any | `fullName, phone, email?, address?, gender?, dateOfBirth?, joiningDate?, trainerId?, whatsappOptIn{status,source}` | 201 | 409 phone exists in branch |
| GET `/branches/:branchId/members` | List/search | Any | `q?, status?, membershipStatus?, expiringInDays?, trainerId?, joinedFrom?, joinedTo?, page, limit, sort` | 200 | — |
| GET `/members/:memberId` | Profile (+current membership) | Any | — | 200 | — |
| PATCH `/members/:memberId` | Edit | Any | editable fields | 200 | 409 |
| POST `/members/:memberId/photo` | Upload photo | Any | multipart `file` ≤5MB | 200 | 415, 502 |
| POST `/members/:memberId/archive` | Archive | Any | `reason?` | 200 | — |
| POST `/members/:memberId/restore` | Restore | Any | — | 200 | — |
| PATCH `/members/:memberId/whatsapp-consent` | Record opt-in/out | Any | `status, source` | 200 | — |

(Cross-branch owner search: `GET /members?branchId=&q=…` — Owner only.)

## 6. Membership Plans & Memberships

| Method & URL | Purpose | Role | Body / Query | Success | Errors |
|---|---|---|---|---|---|
| POST `/branches/:branchId/plans` | Create plan | Any | `name, planType, duration{unit,value}, price, description?` | 201 | 409 name |
| GET `/branches/:branchId/plans` | List | Any | `status?` | 200 | — |
| PATCH `/plans/:planId` | Edit (affects only future memberships) | Any | fields | 200 | — |
| POST `/plans/:planId/archive` | Archive | Any | — | 200 | — |
| POST `/members/:memberId/memberships` | Assign plan | Any | `planId, startDate?, discount?, initialPayment?{amount,method,reference?}` | 201 membership | 409 overlaps; 422 |
| GET `/members/:memberId/memberships` | History | Any | — | 200 | — |
| POST `/memberships/:id/renew` | Renew | Any | `planId?, startDate?, discount?, initialPayment?` | 201 | 409 |
| POST `/memberships/:id/cancel` | Cancel | Any | `reason` | 200 | 409 already ended |
| GET `/branches/:branchId/memberships` | List | Any | `status?, paymentStatus?, endFrom?, endTo?` | 200 | — |
| GET `/branches/:branchId/memberships/expiring` | Expiry report | Any | `days=7` | 200 | — |

## 7. Attendance

**Current MVP routes:** `GET /attendance?branchId?` lists today's check-ins; `POST /attendance/check-in` accepts `{ memberId, branchId? }`. A member can be checked in once per local branch day. Both routes require active staff authentication and enforce branch scope.

| Method & URL | Purpose | Role | Body / Query | Success | Errors |
|---|---|---|---|---|---|
| POST `/branches/:branchId/attendance` | Check-in | Any | `memberId, overrideReason?` | 201 | 409 already checked in; 422 no active membership (without override) |
| POST `/attendance/:id/check-out` | Check-out | Any | — | 200 | 409 disabled/already out |
| GET `/branches/:branchId/attendance` | Daily/range list | Any | `date? , from?, to?, memberId?` | 200 | — |
| GET `/members/:memberId/attendance` | Member history | Any | `from?, to?` | 200 | — |
| GET `/branches/:branchId/attendance/summary` | Monthly stats | Any | `month=YYYY-MM` | 200 | — |
| DELETE `/attendance/:id` | Remove mistaken entry | Any | `reason` | 204 (audited) | — |

## 8. Payments

| Method & URL | Purpose | Role | Body / Query | Success | Errors |
|---|---|---|---|---|---|
| POST `/memberships/:id/payments` | Record payment | Any | `amount, method, reference?, paidAt?, notes?` (+`Idempotency-Key`) | 201 `{payment, membership}` | 422 amount > due / ≤ 0; 409 cancelled |
| POST `/payments/:id/refund` | Refund | Any [Q: owner-only?] | `amount, reason, method` | 201 | 422 exceeds refundable |
| GET `/payments/:id` | Detail | Any | — | 200 | — |
| GET `/payments/:id/receipt` | Receipt (JSON or PDF `?format=pdf`) | Any | — | 200 | — |
| GET `/branches/:branchId/payments` | List | Any | `from, to, method?, memberId?, entryType?` | 200 | — |
| GET `/branches/:branchId/dues` | Pending payments | Any | `minDue?` | 200 | — |
| POST `/payments/:id/send-confirmation` | Resend WhatsApp confirmation | Any | — | 202 | 409 no opt-in |

## 9. Trainers

**Current MVP routes:** `GET /trainers?branchId?`, `POST /trainers` (`name, branchId?, phone?, specialty?`), `POST /trainers/:trainerId/assign` (`memberId`), and `POST /trainers/:trainerId/archive`. Trainers and assigned members must belong to the same gym and branch.

| Method & URL | Purpose | Role | Body | Success | Errors |
|---|---|---|---|---|---|
| POST `/branches/:branchId/trainers` | Add | Any | `fullName, phone, email?, specialization?, schedule?, salary?` | 201 | — |
| GET `/branches/:branchId/trainers` | List | Any | `status?` | 200 | — |
| GET `/trainers/:id` | Detail (+assigned count) | Any | — | 200 | — |
| PATCH `/trainers/:id` | Edit | Any | fields | 200 | — |
| POST `/trainers/:id/photo` | Upload photo | Any | multipart | 200 | 502 |
| PUT `/trainers/:id/schedule` | Set schedule | Any | `schedule[]` | 200 | 422 overlap |
| POST `/trainers/:id/assign-members` | Assign | Any | `memberIds[]` | 200 | 404 member other branch |
| PATCH `/trainers/:id/status` | Activate/deactivate | Any | `status` | 200 | 409 has assigned members (reassign first) |

## 10. Expenses

**Current MVP routes:** `GET /expenses?branchId?` lists the 100 most recent entries; `POST /expenses` records `{ category, amount, description?, occurredAt?, branchId? }`. Amounts are positive whole rupees. Monthly totals are included in `GET /operations-overview?branchId?`.

| Method & URL | Purpose | Role | Body / Query | Success |
|---|---|---|---|---|
| POST `/branches/:branchId/expenses` | Record | Any | `category, amount, expenseDate, description?, paymentMethod` | 201 |
| GET `/branches/:branchId/expenses` | List | Any | `from, to, category?` | 200 |
| PATCH `/expenses/:id` | Edit (audited) | Any | fields | 200 |
| DELETE `/expenses/:id` | Soft delete | Any | `reason` | 204 |
| GET `/branches/:branchId/expenses/summary` | Totals by category | Any | `from, to` | 200 |
| GET `/expense-categories` / POST | List / add custom | Any / Owner | `name` | 200/201 |

## 11. WhatsApp & Notifications

**Current MVP support:** `PATCH /members/:memberId` accepts `whatsappOptIn: "opted_in" | "opted_out"` to record staff-confirmed consent. The mobile app only offers a prefilled WhatsApp link to opted-in members; automated delivery, scheduling, and provider webhooks are not implemented.

| Method & URL | Purpose | Role | Body / Query | Success | Errors |
|---|---|---|---|---|---|
| GET `/whatsapp/templates` | Available approved templates | Any | — | 200 | — |
| POST `/branches/:branchId/notifications/announcement` | Announcement (closure, maintenance, general) | Any | `type, templateName, variables, audience{all\|activeOnly\|memberIds[]}` | 202 `{queued, skipped}` | 422; 429 |
| POST `/members/:memberId/notifications` | Single message | Any | `type, templateName, variables` | 202 | 409 no opt-in |
| GET `/branches/:branchId/notifications` | History | Any | `status?, type?, memberId?, from?, to?` | 200 | — |
| POST `/notifications/:id/retry` | Retry failed | Any | — | 202 | 409 not retryable |
| GET `/webhooks/whatsapp` | Meta verification handshake | Public (verify token) | `hub.mode, hub.verify_token, hub.challenge` | 200 echo challenge | 403 |
| POST `/webhooks/whatsapp` | Status/inbound events | Public (signature) | Meta payload | 200 fast | 401 bad signature |

## 12. Reports

| Method & URL | Purpose | Role | Query | Success |
|---|---|---|---|---|
| GET `/reports/owner/overview` | Consolidated KPIs | Owner | `from, to` | 200 |
| GET `/reports/owner/branch-comparison` | Compare branches | Owner | `from, to, metrics?` | 200 |
| GET `/reports/owner/monthly` / `/yearly` | Trend | Owner | `year` / `month` | 200 |
| GET `/branches/:branchId/reports/summary` | Branch KPIs | Any | `from, to` | 200 |
| GET `/branches/:branchId/reports/revenue` | Revenue detail | Any | `from, to, groupBy=day\|method` | 200 |
| GET `/branches/:branchId/reports/attendance` | Attendance report | Any | `month` | 200 |
| GET `/branches/:branchId/reports/expiry` | Membership expiry | Any | `days` | 200 |
| POST `/reports/pdf` | Generate PDF | Owner (consolidated or any branch) / Manager (own branch only) | `{type, branchId?, from, to}` | 200 `application/pdf` stream; or 202 `{jobId}` if queued |

Manager requests to consolidated/other-branch reports → `403 BRANCH_FORBIDDEN`.

## 13. Health

`GET /health` (liveness), `GET /ready` (DB check) — public, no data.

## 14. Example

```http
POST /api/v1/memberships/665f1c2a9b1e8a0012a70001/payments
Authorization: Bearer eyJ...
Idempotency-Key: 6f1d...-c2
Content-Type: application/json

{ "amount": 300000, "method": "upi", "reference": "UPI-4839201" }
```
```json
{ "success": true, "data": {
  "payment": { "_id": "665f...", "receiptNo": "KOT-2026-00413", "amount": 300000, "entryType": "payment" },
  "membership": { "netPrice": 450000, "amountPaid": 300000, "amountDue": 150000, "paymentStatus": "partial" } } }
```
