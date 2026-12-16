# 01 — Project Overview

## 1. What GymPilot Is

GymPilot is a **multi-branch gym management mobile application delivered as a SaaS platform**. It is built as a real, scalable product that could serve many independent gym businesses (multi-tenant), not as a single-gym college prototype.

## 2. Vision

Simplify and automate gym business management through one centralized mobile app:

- Owners manage branches, staff, members, payments and analytics.
- Managers manage their assigned branch efficiently.
- Members are served through WhatsApp only.

## 3. Objectives

| # | Objective | Delivered by |
|---|---|---|
| 1 | Simplify gym operations | Single app for all daily tasks |
| 2 | Multi-branch management | Gym → Branch hierarchy |
| 3 | Centralize member data | `members` collection |
| 4 | Track memberships/renewals | `memberships`, expiry job |
| 5 | Manage attendance | `attendance` |
| 6 | Track payments & expenses | `payments`, `expenses` |
| 7 | Manage trainers | `trainers` |
| 8 | Automate WhatsApp | `notifications`, jobs, Cloud API |
| 9 | Financial/operational reports | Report services + PDF |
| 10 | Owner analytics | Aggregation endpoints |

## 3.1 Scope

**In scope (first release) [Confirmed]:** everything in Modules 1–11 of doc 02.

**Out of scope for first release:** member-facing app, online payment gateway, QR attendance, equipment/inventory, fitness tracking, AI insights (see doc 17).

## 4. Users and Roles

```mermaid
flowchart TB
  O[Gym Owner] -->|owns| G[Gym Business]
  G --> B1[Branch A]
  G --> B2[Branch B]
  B1 --> M1[Manager A]
  B2 --> M2[Manager B]
  B1 --> Mem1[Members - WhatsApp only]
  B2 --> Mem2[Members - WhatsApp only]
```

| Role | Has app account | Scope |
|---|---|---|
| Owner | Yes | Entire gym business, all branches |
| Manager | Yes (after approval) | Exactly one branch |
| Member | No | Data managed by staff; receives WhatsApp |

### Permission summary

| Capability | Owner | Manager |
|---|---|---|
| Register gym / create branches | ✅ | ❌ |
| Invite/approve/remove managers | ✅ | ❌ |
| View all branches | ✅ | ❌ |
| Consolidated analytics & PDF | ✅ | ❌ (unless explicitly authorized — [Open Question] Q4) |
| Branch-level analytics & PDF | ✅ any branch | ✅ own branch |
| Members, memberships, attendance, payments, expenses, trainers | ✅ any branch | ✅ own branch |
| Send WhatsApp messages | ✅ | ✅ own branch |
| Business settings | ✅ | ❌ |

## 5. Key Product Rules

1. A manager belongs to **exactly one branch**; a branch has **one primary manager**.
2. A manager never gains access just by typing an owner's email or phone number — the owner must approve or invite.
3. Every branch-specific record carries `gymId` **and** `branchId`.
4. Members have no login and no data access.
5. Money reports separate *sold* from *collected*.
6. WhatsApp messages go only to members who have opted in.

## 6. Glossary

| Term | Meaning |
|---|---|
| Gym (business) | The tenant; owned by one owner |
| Branch | A physical gym location under a gym |
| Plan | A template (name, duration, price) |
| Membership | A member's purchased instance of a plan with dates |
| Membership price | Agreed price for that membership |
| Amount paid | Sum of payments received against it |
| Amount due | Price − amount paid (net of refunds, see doc 12) |
| Collected revenue | Cash actually received minus refunds |
| Template (WhatsApp) | Pre-approved message format required by Meta |
| Opt-in | Member's consent to receive WhatsApp messages |

## 7. Assumptions [Recommended]

- Currency is INR (₹) in the first release; stored in the smallest unit (paise) as integers.
- Dates stored in UTC; each branch has an IANA timezone (default `Asia/Kolkata`).
- One owner per gym business in the first release (co-owners are an open question).

## 8. Document Map

See the index in [README.md](README.md).
