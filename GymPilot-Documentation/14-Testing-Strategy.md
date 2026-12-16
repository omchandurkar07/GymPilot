# 14 — Testing Strategy

## 1. Test Pyramid

| Level | Scope | Tools [R] | Target |
|---|---|---|---|
| Unit | Services, utils (dates, money, calculations), validators, middleware | Jest | ≥ 80% on services/utils |
| Integration | Express routes + real MongoDB (in-memory replica set/`mongodb-memory-server`) with mocked WhatsApp/Cloudinary/OAuth | Jest + Supertest | Every endpoint, happy + failure paths |
| API/contract | Postman/Newman collections per module; run in CI against staging | Postman, Newman | Smoke + regression |
| Mobile component | Components/hooks/forms | Jest + React Native Testing Library | Critical forms and guards |
| E2E | Full flows on emulator/device | Maestro or Detox | Top ~10 flows |
| Security | Authz matrix, injection, rate limits, dependency audit | Jest/Supertest, `npm audit`, ZAP [R] | All release builds |
| Manual/UAT | Real devices, with a pilot gym | Checklist | Pre-release |

CI (GitHub Actions): lint → type-check → unit → integration → build; E2E on main/release branches.

## 2. Test Data

Seed script creates: Gym A (owner A, branches A1/A2, managers MA1/MA2), Gym B (owner B, branch B1, manager MB1), members with varied membership states, payments (full/partial/refund), expenses, notifications. Fixtures for time (`Date` frozen) and timezones.

## 3. Example Scenarios

### Authentication
| ID | Scenario | Expected |
|---|---|---|
| AU-1 | Owner registers with valid data | 201; gym created; tokens issued |
| AU-2 | Register with existing email | 409 |
| AU-3 | Manager registers | `pending`; no gymId/branchId; login returns 403 `ACCOUNT_NOT_ACTIVE` |
| AU-4 | Wrong password ×5 | Account locked 15 min; 423 |
| AU-5 | Expired access token | 401 `TOKEN_EXPIRED`; refresh succeeds |
| AU-6 | Reuse of rotated refresh token | 401; whole token family revoked |
| AU-7 | Forged social token | 401 |
| AU-8 | Password reset token reused/expired | 400 |
| AU-9 | After password reset | Old sessions revoked |

### Owner permissions
| ID | Scenario | Expected |
|---|---|---|
| OW-1 | Owner A reads branch of Gym B | 404 |
| OW-2 | Owner creates branch with duplicate name | 409 |
| OW-3 | Owner approves manager | Transaction: user active, branch.managerId set |
| OW-4 | Owner approves second manager for same branch | 409 |
| OW-5 | Owner requests consolidated report | 200 totals = Σ branches |

### Manager permissions & branch isolation (critical)
| ID | Scenario | Expected |
|---|---|---|
| MG-1 | MA1 `GET /branches/A2/members` | 403/404 |
| MG-2 | MA1 `GET /members/{A2 member id}` | 404 |
| MG-3 | MA1 `POST /branches/A1/members` with body `branchId: A2` | Body value ignored; record in A1 |
| MG-4 | MA1 requests consolidated report / `POST /reports/pdf` for A2 | 403 |
| MG-5 | MA1 calls `POST /manager-invitations/:id/approve` | 403 |
| MG-6 | Manager removed → next request with old access token | 401/403 immediately |
| MG-7 | Manager from Gym B uses Gym A's `gymCode` | Creates only a *pending request*; no data access |
| MG-8 | Aggregation endpoints | Never include other branches' totals |
| MG-9 | Attach trainer from another branch to member | 404/422 |

### Members
Create (valid); duplicate phone in same branch (409) but allowed in another branch; edit; archive keeps payments; search by prefix; filter expiring ≤ 7 days; photo >5 MB (413/422); non-image (415).

### Memberships
Month-end date fixtures (31 Jan + 1 month → 27 Feb; leap year); renewal while active starts next day; expired renewal starts on chosen date; plan price change doesn't alter existing membership; cancel; status job flips `upcoming→active→expired`.

### Payments
Full payment → `paid`; partial → `partial` with correct due; overpay → 422; refund > paid → 422; refund reduces collected revenue in refund period; concurrent payments (idempotency key replay returns same payment); receipt numbers unique and sequential under concurrency; payment on cancelled membership → 409; no update/delete route exists.

### Attendance
Check-in creates record; second check-in same day → 409; check-in without active membership → 422 unless override with reason; check-out before check-in → 422; timezone boundary (23:50 vs 00:10 local); monthly summary percentages.

### WhatsApp
Expiry job creates exactly one notification per membership/offset even if run twice; skips no-opt-in and archived; webhook with bad signature → 401; status never downgrades; failed transient → retry with backoff; STOP inbound sets opt-out; announcement preview counts accurate.

### Reports
Revenue = payments − refunds in range; cash-basis example from doc 12 reproduces exactly (Jan ₹2,000; Feb ₹1,200); consolidated = Σ branch values; margin recomputed from totals; date-range boundaries in IST; PDF generation returns valid PDF and respects role scoping.

### API validation
Missing/invalid fields → 422 with `details`; `$gt` objects in body → rejected; oversized body → 413; unknown fields stripped; pagination limit capped.

### Mobile UI
Form validation messages; auth gate redirects by role; manager cannot reach owner routes; token refresh on 401 transparent; offline banner; loading/empty/error states; accessibility labels.

### Error handling
Cloudinary down → member saved without photo, warning shown; WhatsApp down → notifications queued and retried; DB down → `/ready` fails, 503 envelope; unexpected error → generic 500 without stack.

## 4. E2E Flows (Maestro/Detox)

1. Owner registers → creates branch → invites manager.
2. Manager registers with invite → owner approves → manager logs in.
3. Manager adds member → assigns plan → records partial payment.
4. Check-in member.
5. Renew membership.
6. Send announcement; verify history.
7. Owner views consolidated dashboard; exports PDF.
8. Manager attempts forbidden navigation → blocked.

## 5. Non-Functional Tests

Load test list endpoints and report aggregations (k6/Artillery) with 100k members/1M payments seed; verify index usage with `explain()`; chaos test job double-run.

## 6. Exit Criteria

All critical-priority tests (auth, isolation, payments, reports) pass; no open high/critical security issues; E2E flows green on Android and iOS.
