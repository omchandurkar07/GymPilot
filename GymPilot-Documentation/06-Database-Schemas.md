# 06 — Database Schemas

Conventions (apply to every collection unless stated):

- `_id: ObjectId` auto-generated.
- `createdAt`, `updatedAt: Date` via Mongoose `timestamps: true`.
- Money: integer **paise**. Dates: UTC `Date`.
- `R` = required, `O` = optional. Index lists are repeated from doc 05 for convenience.
- Tenant-owned docs carry `gymId`; branch-owned docs also carry `branchId`.

---

## 1. `users`

**Purpose:** Accounts for owners and managers (members are *not* users).

| Field | Type | Req | Default / Validation |
|---|---|---|---|
| fullName | String | R | 2–80 chars, trimmed |
| email | String | R | lowercase, valid email, **unique** |
| phone | String | R | E.164 |
| passwordHash | String | O | bcrypt hash; absent for social-only accounts; `select: false` |
| role | String | R | enum `owner`,`manager` |
| gymId | ObjectId→gyms | O | Set once gym exists (owner) or approval/invite (manager) |
| branchId | ObjectId→branches | O | Managers only; set on approval |
| status | String | R | enum `active`,`pending`,`rejected`,`suspended`,`removed`; default `pending` for managers, `active` for owners |
| refreshTokens | [{ tokenHash, familyId, deviceInfo, createdAt, expiresAt, revokedAt }] | O | Hashed; capped (e.g. 10 devices); `select: false` |
| passwordReset | { tokenHash, expiresAt } | O | Single-use |
| failedLoginCount, lockedUntil | Number, Date | O | default 0 |
| photoUrl | String | O | Cloudinary URL |
| lastLoginAt | Date | O | |

**Relationships:** `gymId`→gyms, `branchId`→branches.
**Indexes:** `email` unique; `{gymId, role}`.
**Constraint:** manager with status `active` must have `gymId` and `branchId` (validated in service).

```json
{
  "_id": "665f1c2a9b1e8a0012a10001",
  "fullName": "Rohan Mehta",
  "email": "rohan@fitzone.in",
  "phone": "+919876500001",
  "role": "manager",
  "gymId": "665f1c2a9b1e8a0012a00001",
  "branchId": "665f1c2a9b1e8a0012a20001",
  "status": "active",
  "createdAt": "2026-01-10T06:30:00.000Z"
}
```

**Important queries:** find by email for login; list managers `{gymId, role:'manager'}`; revoke tokens by `$pull`.

---

## 2. `socialIdentities`

**Purpose:** Link verified Google, Facebook, or X provider IDs to a GymPilot user without storing provider access tokens.

| Field | Type | Req | Notes |
|---|---|---|---|
| provider | String | R | enum `google`,`facebook`,`x` |
| providerId | String | R | Stable provider subject/user ID |
| userId | ObjectId→users | R | Owning GymPilot account |

**Indexes:** `{provider, providerId}` unique; `{userId}`.
**Constraint:** A provider identity can belong to only one GymPilot user. OAuth access tokens are discarded after backend verification.

## 3. `gyms`

**Purpose:** The tenant — one gym business.

| Field | Type | Req | Notes |
|---|---|---|---|
| name | String | R | 2–100 |
| ownerId | ObjectId→users | R | |
| gymCode | String | R | Unique short public code (e.g. `FITZ-7K3Q`) used in manager access requests; not a secret |
| address | { line1, line2, city, state, postalCode, country } | R | line1, city, state required |
| logoUrl | String | O | |
| settings | Object | O | `currency` (`INR`), `defaultTimezone`, `reminderDaysBeforeExpiry` (default `[7,3,1]`), `checkOutEnabled` (default false), `trainerSalaryEnabled` (default false), `whatsapp` config refs |
| status | String | R | `active`,`suspended`; default `active` |

**Indexes:** `gymCode` unique; `ownerId` unique [Q1].

```json
{
  "_id": "665f1c2a9b1e8a0012a00001",
  "name": "FitZone Fitness",
  "ownerId": "665f1c2a9b1e8a0012a10000",
  "gymCode": "FITZ-7K3Q",
  "address": { "line1": "12 MG Road", "city": "Pune", "state": "Maharashtra", "postalCode": "411001", "country": "IN" },
  "settings": { "currency": "INR", "reminderDaysBeforeExpiry": [7, 3, 1], "checkOutEnabled": false, "trainerSalaryEnabled": false },
  "status": "active"
}
```

---

## 4. `branches`

**Purpose:** A physical location under a gym.

| Field | Type | Req | Notes |
|---|---|---|---|
| gymId | ObjectId | R | |
| name | String | R | 2–100 |
| nameLower | String | R | For uniqueness |
| address | Object (as gyms) | R | |
| phone | String | O | E.164 |
| timezone | String | R | IANA; default `Asia/Kolkata` |
| managerId | ObjectId→users | O | Primary manager; at most one |
| status | String | R | `active`,`inactive`; default `active` |
| receiptSeq | Number | R | Counter for receipt numbers; default 0 |
| openingHours | [{day, open, close}] | O | |

**Indexes:** `{gymId, nameLower}` unique; `{managerId}` unique sparse; `{gymId, status}`.

```json
{
  "_id": "665f1c2a9b1e8a0012a20001",
  "gymId": "665f1c2a9b1e8a0012a00001",
  "name": "FitZone Kothrud",
  "nameLower": "fitzone kothrud",
  "timezone": "Asia/Kolkata",
  "managerId": "665f1c2a9b1e8a0012a10001",
  "status": "active",
  "receiptSeq": 412
}
```

**Queries:** list `{gymId}`; atomic receipt number via `findOneAndUpdate({_id}, {$inc:{receiptSeq:1}})`.

---

## 5. `managerInvitations`

**Purpose:** Controls manager access — both owner invitations and manager access requests.

| Field | Type | Req | Notes |
|---|---|---|---|
| gymId | ObjectId | R | |
| branchId | ObjectId | R | Target / requested branch |
| type | String | R | `invite` (owner-initiated) \| `request` (manager-initiated) |
| invitedEmail / invitedPhone | String | O | For `invite`; used to match registration |
| userId | ObjectId→users | O | Set when manager registers (always for `request`) |
| codeHash | String | O | SHA-256 of single-use code (invites only) |
| status | String | R | `pending`,`approved`,`rejected`,`revoked`,`expired`,`accepted`; default `pending` |
| createdBy | ObjectId→users | R | Owner (invite) or requesting user |
| decidedBy / decidedAt | ObjectId / Date | O | |
| decisionNote | String | O | ≤ 300 chars |
| expiresAt | Date | R | default +7 days |

**Indexes:** `{gymId, status, createdAt:-1}`; `{codeHash}` unique sparse; `{userId, status}`; partial unique `{userId}` where `status='pending'` (one pending request per user).

```json
{
  "_id": "665f1c2a9b1e8a0012a30001",
  "gymId": "665f1c2a9b1e8a0012a00001",
  "branchId": "665f1c2a9b1e8a0012a20001",
  "type": "request",
  "userId": "665f1c2a9b1e8a0012a10001",
  "status": "approved",
  "decidedBy": "665f1c2a9b1e8a0012a10000",
  "decidedAt": "2026-01-11T09:00:00.000Z",
  "expiresAt": "2026-01-17T06:00:00.000Z"
}
```

**Queries:** pending queue for owner `{gymId, status:'pending'}`; find by `codeHash` at registration.

---

## 6. `members`

**Purpose:** Gym customers (no login).

| Field | Type | Req | Notes |
|---|---|---|---|
| gymId, branchId | ObjectId | R | |
| fullName | String | R | 2–80 |
| fullNameLower | String | R | Search |
| phone | String | R | E.164; unique per branch |
| email | String | O | |
| address | Object/String | O | |
| gender | String | O | enum `male`,`female`,`other`,`undisclosed` [Q5] |
| dateOfBirth | Date | O | Not in future [Q5] |
| photo | { url, publicId } | O | Cloudinary |
| joiningDate | Date | R | default now |
| status | String | R | `active`,`inactive`,`archived`; default `active` |
| trainerId | ObjectId→trainers | O | Same branch |
| whatsappOptIn | { status, at, source, recordedBy } | R | `status`: `opted_in`,`opted_out`,`unknown` (default `unknown`); source e.g. `registration_form`,`verbal_recorded`,`inbound_message` |
| currentMembershipId | ObjectId→memberships | O | Denormalized pointer [R] |
| membershipStatus | String | O | `none`,`upcoming`,`active`,`expired` — denormalized [R] |
| archivedAt | Date | O | |

**Indexes:** `{gymId,branchId,phone}` unique; `{gymId,branchId,status,fullNameLower}`; `{gymId,branchId,trainerId}`; `{gymId,branchId,membershipStatus}`.

```json
{
  "_id": "665f1c2a9b1e8a0012a40001",
  "gymId": "665f1c2a9b1e8a0012a00001",
  "branchId": "665f1c2a9b1e8a0012a20001",
  "fullName": "Anita Deshpande",
  "fullNameLower": "anita deshpande",
  "phone": "+919822012345",
  "joiningDate": "2026-01-12T00:00:00.000Z",
  "status": "active",
  "trainerId": "665f1c2a9b1e8a0012a60001",
  "whatsappOptIn": { "status": "opted_in", "at": "2026-01-12T05:10:00.000Z", "source": "registration_form" },
  "membershipStatus": "active"
}
```

---

## 7. `membershipPlans`

**Purpose:** Plan templates per branch.

| Field | Type | Req | Notes |
|---|---|---|---|
| gymId, branchId | ObjectId | R | [Q] Plans per branch (assumed) vs. gym-wide |
| name | String | R | e.g. "Quarterly" |
| planType | String | R | `monthly`,`quarterly`,`half_yearly`,`yearly`,`custom` |
| duration | { unit, value } | R | unit `month`\|`day`; monthly=1 month… custom=value days |
| price | Number (paise) | R | ≥ 0 |
| description | String | O | |
| status | String | R | `active`,`archived` |

**Indexes:** `{gymId,branchId,status}`; unique `{gymId,branchId,name}`.

```json
{ "_id": "665f1c2a9b1e8a0012a50001", "gymId": "665f1c2a9b1e8a0012a00001", "branchId": "665f1c2a9b1e8a0012a20001",
  "name": "Quarterly", "planType": "quarterly", "duration": { "unit": "month", "value": 3 }, "price": 450000, "status": "active" }
```

---

## 8. `memberships`

**Purpose:** A member's purchase of a plan; source for expiry and dues.

| Field | Type | Req | Notes |
|---|---|---|---|
| gymId, branchId | ObjectId | R | |
| memberId | ObjectId | R | |
| planId | ObjectId | R | |
| planNameAtPurchase | String | R | Snapshot |
| durationAtPurchase | { unit, value } | R | Snapshot |
| priceAtPurchase | Number | R | Snapshot (paise) |
| discount | Number | O | default 0 (paise) [Q13] |
| netPrice | Number | R | `priceAtPurchase − discount` — the agreed price |
| startDate, endDate | Date | R | Inclusive; branch-local day boundaries stored as UTC |
| status | String | R | `upcoming`,`active`,`expired`,`cancelled` |
| renewalOf | ObjectId→memberships | O | Previous membership |
| amountPaid | Number | R | Net of refunds; recomputed in transaction; default 0 |
| amountDue | Number | R | `max(netPrice − amountPaid, 0)` |
| paymentStatus | String | R | `unpaid`,`partial`,`paid` |
| cancelledAt / cancelReason | Date / String | O | |
| createdBy | ObjectId→users | R | |

**Validation:** `endDate ≥ startDate`.
**Indexes:** `{gymId,branchId,status,endDate}`; `{memberId,startDate:-1}`; `{gymId,branchId,paymentStatus}`.

```json
{
  "_id": "665f1c2a9b1e8a0012a70001",
  "gymId": "665f1c2a9b1e8a0012a00001", "branchId": "665f1c2a9b1e8a0012a20001",
  "memberId": "665f1c2a9b1e8a0012a40001", "planId": "665f1c2a9b1e8a0012a50001",
  "planNameAtPurchase": "Quarterly", "priceAtPurchase": 450000, "discount": 0, "netPrice": 450000,
  "startDate": "2026-01-12T00:00:00.000Z", "endDate": "2026-04-11T00:00:00.000Z",
  "status": "active", "amountPaid": 300000, "amountDue": 150000, "paymentStatus": "partial"
}
```

**Queries:** expiring within 7 days `{gymId,branchId,status:'active',endDate:{$gte:today,$lte:today+7d}}`; dues `{paymentStatus:{$in:['unpaid','partial']}, status:{$ne:'cancelled'}}`.

---

## 9. `payments`

**Purpose:** Append-only money ledger (payments and refunds).

| Field | Type | Req | Notes |
|---|---|---|---|
| gymId, branchId | ObjectId | R | |
| memberId, membershipId | ObjectId | R | |
| entryType | String | R | `payment` \| `refund` |
| amount | Number | R | Positive paise; sign implied by `entryType` |
| method | String | R | `cash`,`upi`,`card`,`bank_transfer` |
| reference | String | O | UPI txn ID, last 4 of card, bank ref |
| paidAt | Date | R | When money moved (default now) |
| receiptNo | String | R | `{branchCode}-{YYYY}-{seq}` |
| refundOf | ObjectId→payments | O | Required when `entryType='refund'` |
| refundReason | String | O | Required for refunds |
| notes | String | O | |
| recordedBy | ObjectId→users | R | |
| idempotencyKey | String | O | unique sparse per branch |

**Immutability:** no update/delete routes. **Indexes:** `{gymId,branchId,paidAt:-1}`; `{membershipId}`; `{memberId,paidAt:-1}`; unique `{branchId,receiptNo}`; unique sparse `{branchId,idempotencyKey}`.

```json
{ "_id": "665f1c2a9b1e8a0012a80001", "gymId": "665f1c2a9b1e8a0012a00001", "branchId": "665f1c2a9b1e8a0012a20001",
  "memberId": "665f1c2a9b1e8a0012a40001", "membershipId": "665f1c2a9b1e8a0012a70001",
  "entryType": "payment", "amount": 300000, "method": "upi", "reference": "UPI-4839201",
  "paidAt": "2026-01-12T05:20:00.000Z", "receiptNo": "KOT-2026-00413" }
```

**Queries:** revenue for range = `$sum` payments − `$sum` refunds over `paidAt`; per-method breakdown via `$group`.

---

## 10. `attendance`

| Field | Type | Req | Notes |
|---|---|---|---|
| gymId, branchId, memberId | ObjectId | R | |
| localDate | String | R | `YYYY-MM-DD` in branch timezone |
| checkInAt | Date | R | default now |
| checkOutAt | Date | O | Only if `checkOutEnabled`; ≥ checkInAt |
| source | String | R | `manual` (v1); `qr` [F] |
| overrideReason | String | O | When checked in without active membership |
| recordedBy | ObjectId→users | R | |

**Indexes:** `{gymId,branchId,localDate,memberId}`; `{memberId,checkInAt:-1}`.
**Rule:** one open visit (no `checkOutAt`) per member per `localDate` [R]; multiple visits per day [Q] (assumed single visit/day when check-out disabled).

```json
{ "_id": "665f1c2a9b1e8a0012a90001", "gymId": "665f1c2a9b1e8a0012a00001", "branchId": "665f1c2a9b1e8a0012a20001",
  "memberId": "665f1c2a9b1e8a0012a40001", "localDate": "2026-02-03", "checkInAt": "2026-02-03T00:45:00.000Z", "source": "manual" }
```

---

## 11. `trainers`

| Field | Type | Req | Notes |
|---|---|---|---|
| gymId, branchId | ObjectId | R | |
| fullName | String | R | |
| phone | String | R | |
| email | String | O | |
| photo | { url, publicId } | O | |
| specialization | [String] | O | e.g. `["weight training","yoga"]` |
| schedule | [{ dayOfWeek 0–6, startTime "HH:mm", endTime }] | O | |
| salary | { enabled, amountMonthly (paise), notes } | O | Only if `settings.trainerSalaryEnabled` |
| status | String | R | `active`,`inactive` |
| joinedAt | Date | O | |

**Indexes:** `{gymId,branchId,status}`. Assigned members are found via `members.trainerId` (no array on trainer — avoids duplication).

```json
{ "_id": "665f1c2a9b1e8a0012a60001", "gymId": "665f1c2a9b1e8a0012a00001", "branchId": "665f1c2a9b1e8a0012a20001",
  "fullName": "Vikram Singh", "phone": "+919811100011", "specialization": ["strength","crossfit"], "status": "active" }
```

---

## 12. `expenses`

| Field | Type | Req | Notes |
|---|---|---|---|
| gymId, branchId | ObjectId | R | |
| category | String | R | Enum list + custom per gym |
| amount | Number | R | > 0 paise |
| expenseDate | Date | R | |
| description | String | O | ≤ 500 |
| paymentMethod | String | R | `cash`,`upi`,`card`,`bank_transfer` |
| receiptImage | { url, publicId } | O | |
| trainerId | ObjectId | O | When category is Trainer Salary |
| recordedBy | ObjectId | R | |
| status | String | R | `active`,`deleted` (soft) |

**Indexes:** `{gymId,branchId,expenseDate:-1}`; `{gymId,branchId,category,expenseDate:-1}`.

```json
{ "_id": "665f1c2a9b1e8a0012aa0001", "gymId": "665f1c2a9b1e8a0012a00001", "branchId": "665f1c2a9b1e8a0012a20001",
  "category": "Rent", "amount": 8500000, "expenseDate": "2026-02-01T00:00:00.000Z", "paymentMethod": "bank_transfer", "status": "active" }
```

---

## 13. `notifications`

**Purpose:** Outbound WhatsApp message log and queue (and message history).

| Field | Type | Req | Notes |
|---|---|---|---|
| gymId, branchId | ObjectId | R | |
| memberId | ObjectId | R | |
| toPhone | String | R | Snapshot at send time |
| channel | String | R | `whatsapp` |
| type | String | R | `expiry_reminder`,`payment_due`,`payment_confirmation`,`closure`,`maintenance`,`announcement`,`renewal_confirmation` |
| templateName, language | String | R | Meta template |
| variables | [String] | R | Ordered template params |
| trigger | String | R | `job`,`event`,`manual` |
| relatedMembershipId / relatedPaymentId | ObjectId | O | |
| dedupeKey | String | R | e.g. `expiry_reminder:{membershipId}:D-3`; unique per branch |
| status | String | R | `queued`,`sent`,`delivered`,`read`,`failed`,`skipped` |
| waMessageId | String | O | From Cloud API |
| attempts / nextAttemptAt | Number / Date | R / O | |
| error | { code, message } | O | |
| skipReason | String | O | e.g. `no_opt_in` |
| sentAt, deliveredAt, readAt | Date | O | |
| createdBy | ObjectId→users | O | null for jobs |

**Indexes:** `{gymId,branchId,createdAt:-1}`; `{status,nextAttemptAt}`; `{waMessageId}` sparse; unique `{branchId,dedupeKey}`.

```json
{ "_id": "665f1c2a9b1e8a0012ab0001", "gymId": "665f1c2a9b1e8a0012a00001", "branchId": "665f1c2a9b1e8a0012a20001",
  "memberId": "665f1c2a9b1e8a0012a40001", "type": "expiry_reminder", "templateName": "membership_expiry_reminder", "language": "en",
  "variables": ["Anita", "Quarterly", "11 Apr 2026"], "dedupeKey": "expiry_reminder:665f1c2a9b1e8a0012a70001:D-3",
  "status": "delivered", "waMessageId": "wamid.HBgM...", "attempts": 1 }
```

---

## Recommended (optional) additions

| Item | Rationale |
|---|---|
| `auditLogs` collection | Immutable record of sensitive actions (see doc 11). Not part of the confirmed 12; add when approved. |
| Separate `sessions` collection | Replace `users.refreshTokens` if device/session counts grow. |
