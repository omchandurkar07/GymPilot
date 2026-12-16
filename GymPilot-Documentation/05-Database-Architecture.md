# 05 — Database Architecture

Per-collection field detail is in [06-Database-Schemas.md](06-Database-Schemas.md). This document explains the design.

## 1. Principles

1. **Reference, don't duplicate.** Related data is linked by `ObjectId`; only deliberate snapshots are copied (e.g. plan price onto a membership).
2. **Every tenant-owned document carries `gymId`; every branch-owned document also carries `branchId`.**
3. **Money in integer paise** (₹1 = 100). No floats.
4. **Append-only financial records.** Payments are never edited; corrections are refund/reversal entries.
5. **Soft delete** for members/expenses/trainers (`status`/`deletedAt`), preserving history and report integrity.
6. **All dates in UTC**; local-day boundaries derived from the branch timezone.

## 2. Entity Relationship Diagram

```mermaid
erDiagram
  USERS ||--o| GYMS : "owns (owner)"
  USERS ||--o{ SOCIALIDENTITIES : "authenticates with"
  GYMS ||--|{ BRANCHES : has
  BRANCHES ||--o| USERS : "primary manager"
  GYMS ||--o{ MANAGERINVITATIONS : issues
  BRANCHES ||--o{ MANAGERINVITATIONS : "targets"
  BRANCHES ||--o{ MEMBERS : has
  BRANCHES ||--o{ MEMBERSHIPPLANS : offers
  BRANCHES ||--o{ TRAINERS : employs
  BRANCHES ||--o{ EXPENSES : incurs
  MEMBERS ||--o{ MEMBERSHIPS : purchases
  MEMBERSHIPPLANS ||--o{ MEMBERSHIPS : "template for"
  MEMBERSHIPS ||--o{ PAYMENTS : "paid by"
  MEMBERS ||--o{ PAYMENTS : "made by"
  MEMBERS ||--o{ ATTENDANCE : records
  TRAINERS ||--o{ MEMBERS : "assigned to"
  MEMBERS ||--o{ NOTIFICATIONS : receives
  BRANCHES ||--o{ NOTIFICATIONS : sends
```

## 3. ObjectId Referencing

- `_id` is MongoDB's 12-byte `ObjectId`, auto-generated.
- A reference field (e.g. `members.branchId`) stores another document's `_id`. Mongoose declares it with `type: ObjectId, ref: 'Branch'`.
- Reads that need related data use `populate()` or `$lookup`; lists should project only needed fields.

**Reference direction decisions**

| Relationship | Stored on | Why |
|---|---|---|
| Gym → owner | `gyms.ownerId` | One owner; fast lookup |
| User → gym | `users.gymId` | Tenant scoping in JWT |
| Manager → branch | `users.branchId` (managers only) | JWT claim; unique per active manager |
| Branch → manager | `branches.managerId` | Enforces one primary manager; unique sparse index |
| Member → branch | `members.branchId` | Scoping |
| Membership → member/plan | `memberships.memberId`, `.planId` | History is queried by member |
| Payment → membership/member | `payments.membershipId`, `.memberId` | Ledger; per-member and per-membership views |

`users.branchId` and `branches.managerId` are a mirrored pair, written together in one transaction during approval/removal. `branches.managerId` is the source of truth.

## 4. Multi-Tenant Design

| Key | Meaning | Where |
|---|---|---|
| `userId` | Authenticated actor | JWT `sub` |
| `role` | `owner` \| `manager` | JWT claim + `users.role` |
| `gymId` | Tenant (business) | All tenant docs |
| `branchId` | Location | All branch docs |

**Strategy:** shared database, shared collections, discriminated by `gymId` (+ `branchId`). Chosen for cost and operational simplicity; revisit per-tenant databases only for very large clients [R].

### Preventing cross-branch / cross-business access

```mermaid
flowchart LR
  R[Request with JWT] --> V[Verify token + load user active?]
  V --> RB[Role check]
  RB --> BA{Branch authorization}
  BA -- manager --> M[branchId param must equal user.branchId]
  BA -- owner --> O[branchId must belong to user.gymId — DB lookup]
  M --> Q[Repository query always includes gymId + branchId]
  O --> Q
```

Rules enforced in code **and** tests:

1. Never trust `gymId`/`branchId` from the body; take them from context.
2. Every query helper requires a tenant context argument; a Mongoose plugin/`pre` hook can reject queries missing `gymId` [R].
3. Resource-by-ID endpoints (e.g. `/members/:id`) load with `{ _id, gymId }` and then verify `branchId` against the actor's access — return **404** (not 403) for out-of-scope IDs to avoid leaking existence.
4. Aggregations always begin with `$match: { gymId, branchId? }`.
5. Managers' JWT `branchId` is re-checked against the DB (`users.branchId`, status) so removal takes effect immediately, not at token expiry.

## 5. Indexing & Query Optimization

| Collection | Index | Purpose |
|---|---|---|
| users | `{ email: 1 }` unique | Login |
| users | `{ gymId: 1, role: 1 }` | List managers |
| socialIdentities | `{ provider: 1, providerId: 1 }` unique; `{ userId: 1 }` | Social login identity mapping |
| gyms | `{ gymCode: 1 }` unique | Manager requests |
| branches | `{ gymId: 1, nameLower: 1 }` unique | Unique name per gym |
| branches | `{ managerId: 1 }` unique sparse | One branch per manager |
| managerInvitations | `{ gymId: 1, status: 1 }`, `{ codeHash: 1 }`, TTL on `expiresAt` for cleanup | Approval queue |
| members | `{ gymId, branchId, phone }` unique | No duplicates |
| members | `{ gymId, branchId, status, fullNameLower }` | List/search |
| members | `{ gymId, branchId, trainerId }` | Trainer view |
| membershipPlans | `{ gymId, branchId, status }` | Plan lists |
| memberships | `{ gymId, branchId, status, endDate }` | Expiry scans (critical) |
| memberships | `{ memberId, startDate: -1 }` | History |
| payments | `{ gymId, branchId, paidAt: -1 }` | Revenue ranges |
| payments | `{ membershipId }`, `{ memberId, paidAt: -1 }` | Ledgers |
| payments | `{ branchId, receiptNo }` unique | Receipts |
| attendance | `{ gymId, branchId, localDate, memberId }` | Daily view, one open visit |
| attendance | `{ memberId, checkInAt: -1 }` | History |
| trainers | `{ gymId, branchId, status }` | Lists |
| expenses | `{ gymId, branchId, expenseDate: -1 }`, `{ ..., category }` | Reports |
| notifications | `{ gymId, branchId, createdAt: -1 }`, `{ status, nextAttemptAt }`, `{ waMessageId }`, unique `{ dedupeKey }` | History, retry, webhook match, idempotency |

**Optimization tips**

- Always paginate (cursor pagination for long histories).
- Use `.lean()` and projections for list endpoints.
- Use compound indexes in ESR order (Equality → Sort → Range).
- Avoid unbounded `$lookup`; for dashboards, prefer pre-aggregated daily summaries when data grows [R].
- Store lower-cased search fields (`fullNameLower`) rather than unindexed regex scans; use prefix regex (`^`) only.

## 6. Transactions

Use MongoDB multi-document transactions (replica set / Atlas) for:

1. Record payment + update membership totals.
2. Approve manager: invitation, user, branch.
3. Create membership + initial payment.

## 7. Denormalized Fields (deliberate)

| Field | Reason |
|---|---|
| `memberships.priceAtPurchase`, `planNameAtPurchase`, `durationAtPurchase` | Plan edits must not rewrite history |
| `memberships.amountPaid`, `amountDue`, `paymentStatus` | Fast list/due queries; recomputed from payments inside transactions (ledger remains source of truth) |
| `members.currentMembershipId` / `membershipStatus` [R] | Fast member lists with status filter; maintained by status job |

Anything else is referenced, not copied.

## 8. Data Retention & Backup

Archive rather than delete; Atlas continuous backup (production); documented restore drill. See doc 15.
