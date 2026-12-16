# 02 — Product Requirements Document (PRD)

Tags: **[C]** Confirmed · **[R]** Recommended · **[F]** Future · **[Q]** Open Question.
API paths are summarized here and fully specified in [08](08-API-Documentation.md). Collections are specified in [06](06-Database-Schemas.md).

---

## 1. Module 1 — Authentication & Authorization

| Item | Detail |
|---|---|
| Purpose | Identify users and enforce role and branch access |
| Roles | Owner, Manager |
| Features | Owner registration [C]; manager registration [C]; login [C]; Google/Facebook/X login [C]; JWT access tokens [C]; refresh/session strategy [C]; bcrypt hashing [C]; RBAC [C]; branch-level access control [C]; password recovery [C] |
| Inputs | Registration: fullName, email, phone, password (+ gym details for owner; gym details + requested branch for manager) |
| Output | Access token (short-lived), refresh token, user profile with role/gymId/branchId/status |
| Business rules | Email unique per user; owner account active on registration; manager account is `pending` until approved; social login still requires role selection and completing missing fields (phone, business) |
| Validation | Email format; phone E.164 (e.g. +919876543210); password ≥ 8 chars, upper/lower/digit; fullName 2–80 chars |
| Backend | Hash passwords, issue/rotate/revoke tokens, verify OAuth provider tokens server-side, send reset emails |
| Collections | `users`, `gyms`, `managerInvitations` |
| Endpoints | `/auth/register/owner`, `/auth/register/manager`, `/auth/login`, `/auth/social/:provider`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password` |
| Errors | 409 email exists; 401 bad credentials; 403 manager not approved; 429 rate limit; 400 validation |

## 2. Module 2 — Gym Business Management

| Item | Detail |
|---|---|
| Purpose | Maintain the business (tenant) and its branches |
| Roles | Owner (full), Manager (read own branch) |
| Features | Business profile, address, settings [C]; multiple branches [C]; create/edit branch [C]; activate/deactivate [C]; assign branch manager [C] |
| Inputs | Gym: name, address, logo(opt). Branch: name, address, phone, timezone, opening hours(opt) |
| Business rules | Branch names unique within a gym; deactivated branch is read-only (no new members/payments) and its manager cannot log in to write — [Q] Q6; max one primary manager per branch |
| Validation | Name 2–100 chars; address required |
| Collections | `gyms`, `branches`, `users` |
| Endpoints | `/gyms/me`, `/branches` CRUD, `/branches/:id/status`, `/branches/:id/manager` |
| Errors | 404 branch; 409 duplicate name; 409 branch already has manager |

## 3. Module 3 — Manager Management

| Item | Detail |
|---|---|
| Purpose | Control who can manage a branch |
| Roles | Owner |
| Features | Invite manager [C]; approve/reject requests [C]; assign to branch [C]; remove manager [C]; manager profile [C]; access restrictions [C] |
| Two entry paths | (a) **Owner invitation**: owner enters manager's email/phone + branch → single-use invite code/link. (b) **Access request**: manager registers with the gym's public `gymCode` and requested branch → owner approves or rejects |
| Business rules | Access only after `approved`; approval binds user to one `branchId`; invitations expire (default 7 days); one pending request per user; approving fails if branch already has an active manager; removal revokes all sessions |
| Collections | `managerInvitations`, `users`, `branches` |
| Endpoints | `/manager-invitations` (create/list/revoke), `/manager-invitations/:id/approve`, `/manager-invitations/:id/reject`, `/managers`, `/managers/:id` |

## 4. Module 4 — Member Management

| Item | Detail |
|---|---|
| Purpose | Single source of truth for member data |
| Roles | Owner (any branch), Manager (own) |
| Fields | fullName*, phone*, email, address, photo (Cloudinary), gender [R optional], dateOfBirth [R optional], joiningDate*, status (`active`/`inactive`/`archived`), whatsappOptIn |
| Features | Register, edit, archive (soft delete) [C], membership history, search & filters [C] |
| Rules | Phone unique per branch; archive never deletes payments/attendance; "active" is derived from having a current membership, `status` captures manual inactivity/archive (see doc 12) |
| Validation | Phone E.164; photo ≤ 5 MB JPEG/PNG/WebP |
| Filters | status, membership status, expiring within N days, trainer, joining date range, text search (name/phone) |
| Collections | `members`, `memberships`, `payments`, `attendance` |
| Endpoints | `/branches/:branchId/members` CRUD, `/members/:id/archive`, `/members/:id/photo` |

## 5. Module 5 — Membership Management

| Item | Detail |
|---|---|
| Purpose | Plans and each member's membership lifecycle |
| Plans | Monthly (1), Quarterly (3), Half-yearly (6), Yearly (12), Custom (N days) [C] |
| Features | Create plans; assign plan; start/end date; expiry tracking; renewal; history; status; expiring report [C] |
| Rules | End date = start + plan duration (calendar months for month-based plans, days for custom) − 1 day inclusive [R]; price is **snapshotted** onto the membership; renewal starts the day after current end date if still active, otherwise on chosen date [R]; only one `active` membership per member at a time [R] [Q] Q7; statuses: `upcoming`, `active`, `expired`, `cancelled` |
| Collections | `membershipPlans`, `memberships` |
| Endpoints | `/branches/:id/plans`, `/members/:id/memberships`, `/memberships/:id/renew`, `/memberships/:id/cancel`, `/branches/:id/memberships/expiring` |

## 6. Module 6 — Attendance

| Item | Detail |
|---|---|
| Purpose | Record gym visits |
| Features | Daily attendance and check-in [C]; check-out if enabled [C]; history, date filters, monthly report, per-member stats [C]; QR attendance [F] |
| Rules | One open visit per member per branch per local day [R]; check-in blocked when member has no active membership (manager may override with reason) [Q] Q8; check-out ≥ check-in |
| Collections | `attendance` |
| Endpoints | `/branches/:id/attendance` (check-in), `/attendance/:id/check-out`, `/members/:id/attendance`, `/branches/:id/attendance/summary` |

## 7. Module 7 — Payment Management

| Item | Detail |
|---|---|
| Purpose | Record money received/returned against memberships |
| Methods | Cash, UPI, card, bank transfer [C] |
| Features | Record payment; full/partial; pending; history; confirmation; refund records; receipts; filters; revenue reports [C] |
| Rules | Payments are **append-only**; corrections are made via a reversing/refund entry; amount > 0; a payment cannot exceed outstanding due unless flagged as advance [Q] Q9; refund cannot exceed amount paid; receipt number sequential per branch |
| Definitions | See doc 12 §2 (price vs paid vs due vs collected) |
| Collections | `payments`, `memberships`, `notifications` |
| Endpoints | `/memberships/:id/payments`, `/payments/:id/refund`, `/payments/:id/receipt`, `/branches/:id/payments` |

## 8. Module 8 — Trainer Management

| Item | Detail |
|---|---|
| Features | Add/edit trainers; photo; contact; specialization; salary/payment records *if enabled* [C]; schedules; assign members; status [C] |
| Rules | Trainer belongs to one branch; member has at most one primary trainer [R]; salary records feed expenses (category `Trainer Salary`) rather than a separate ledger [R] [Q] Q10 |
| Collections | `trainers`, `members`, `expenses` |
| Endpoints | `/branches/:id/trainers` CRUD, `/trainers/:id/assign-members`, `/trainers/:id/schedule` |

## 9. Module 9 — Expense Management

| Item | Detail |
|---|---|
| Fields | category*, amount*, date*, description, paymentMethod*, branchId |
| Categories [R] | Rent, Utilities, Trainer Salary, Staff Salary, Equipment, Maintenance, Marketing, Supplies, Other (owner may add custom) |
| Rules | Branch-scoped; amounts > 0; soft delete; edits audited |
| Collections | `expenses` |
| Endpoints | `/branches/:id/expenses` CRUD, `/branches/:id/expenses/summary` |

## 10. Module 10 — WhatsApp Automation

| Item | Detail |
|---|---|
| Purpose | Notify members automatically and on demand |
| Messages [C] | Expiry reminders, payment due reminders, payment confirmations, gym closure, maintenance, announcements |
| Also [C] | Message templates, consent/opt-in, delivery status, failed message handling, message history |
| Rules | Only opted-in members; only Meta-approved templates outside the 24-hour window; idempotent job runs (no duplicate reminders); retries with backoff |
| Collections | `notifications`, `members`, `memberships`, `payments` |
| Endpoints | `/branches/:id/notifications`, `/notifications/announcements`, `/webhooks/whatsapp` |
| Details | [13-WhatsApp-Automation.md](13-WhatsApp-Automation.md) |

## 11. Module 11 — Analytics & Reports

| Item | Detail |
|---|---|
| Owner reports [C] | Total/active/inactive members, new registrations, renewals, revenue, expenses, operating profit, branch comparison, monthly/yearly, consolidated PDF |
| Manager reports [C] | Branch members, revenue, expenses, attendance, expiry, performance |
| Rules | All formulas in [12](12-Business-Logic-and-Calculations.md); managers only receive their own branch |
| Endpoints | `/reports/owner/overview`, `/reports/owner/branch-comparison`, `/branches/:id/reports/*`, `/reports/pdf` |

---

## 12. Open Questions

| ID | Question | Default assumed until answered |
|---|---|---|
| Q1 | Are co-owners/multiple owners per gym required? | No: one owner per gym |
| Q2 | Can an owner also manage a branch as a manager (dual role)? | Owner already has full access; no separate manager account |
| Q3 | Is X (Twitter) login required on launch given API access/cost constraints? | Included; behind a feature flag |
| Q4 | Can the owner explicitly authorize a manager to see consolidated reports? | Not in v1 |
| Q5 | Are gender and date of birth needed? | Optional fields |
| Q6 | Behavior of a deactivated branch's manager login | Read-only access |
| Q7 | May a member hold overlapping/upcoming memberships (pre-paid renewal)? | One active + optionally one `upcoming` |
| Q8 | Should check-in be blocked for expired members? | Warn, allow override with reason |
| Q9 | Are advance payments (overpay) allowed? | No |
| Q10 | Do trainer salaries need a dedicated ledger beyond expenses? | Recorded as expenses |
| Q11 | Is there a SaaS subscription/billing layer for gym businesses? | Not in v1 |
| Q12 | Which WhatsApp language(s) for templates? | English first; multi-language [F] |
| Q13 | Tax/GST on memberships and receipts? | Not modelled; price is final amount |
| Q14 | Data retention period for archived members? | Retained indefinitely until owner requests deletion |
| Q15 | Which PDF library? | Recommended: Puppeteer (HTML→PDF) or PDFKit; decide in Phase 10 |

## 13. Non-Functional Requirements [R]

| Area | Target |
|---|---|
| Performance | P95 API < 500 ms for list endpoints (paginated) |
| Availability | 99.5% for production |
| Security | See doc 11 |
| Scalability | Stateless API, horizontally scalable; indexed multi-tenant queries |
| Usability | Core flows (check-in, payment) ≤ 3 taps from dashboard |
| Compatibility | Android 8+, iOS 15+ [R] |
