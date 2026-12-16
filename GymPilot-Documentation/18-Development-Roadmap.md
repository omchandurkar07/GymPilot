# 18 — Development Roadmap

Twelve phases. Durations are rough planning estimates for a small team/solo developer [Recommended], not commitments. Each phase ends only when its **completion criteria** are met.

```mermaid
flowchart LR
  P1[1 Setup] --> P2[2 UI/UX & screens] --> P3[3 Backend & DB] --> P4[4 Auth]
  P4 --> P5[5 Gym & branches] --> P6[6 Members & memberships] --> P7[7 Attendance & payments]
  P7 --> P8[8 Trainers & expenses] --> P9[9 WhatsApp] --> P10[10 Analytics & PDF] --> P11[11 Testing & security] --> P12[12 Deploy & release]
```

---

## Phase 1 — Project Setup & Architecture (≈1 wk)
- **Objectives:** Finalize requirements/open questions; create repo and tooling.
- **Tasks:** Resolve priority open questions (Q1–Q4, Q9, accounting basis); create private GitHub monorepo; set up VS Code, ESLint/Prettier, TypeScript, Expo app skeleton, Express skeleton, CI skeleton; provision dev MongoDB; Postman workspace.
- **Dependencies:** This documentation package.
- **Deliverables:** Repo with skeletons, README, CI running lint, approved PRD.
- **Completion:** Both apps start locally; CI green; open questions logged/decided.

## Phase 2 — UI/UX & Mobile Screens (≈2–3 wks)
- **Objectives:** Build navigable UI with mock data.
- **Tasks:** Design tokens/theme; reusable components; auth screens; owner and manager navigation; list/detail/form screens for all modules (mock services).
- **Dependencies:** Phase 1; doc 09/10.
- **Deliverables:** Clickable app with all catalogued screens.
- **Completion:** Every screen in the catalogue renders with mock data; owner/manager navigation differences verified.

## Phase 3 — Backend & Database (≈2 wks)
- **Objectives:** Backend foundation and data layer.
- **Tasks:** Folder structure; config/env validation; DB connection; all 12 Mongoose models + indexes; error handler, logger, request ID; response envelope; health endpoints; seed script.
- **Dependencies:** Phase 1; docs 05–07.
- **Deliverables:** Running API skeleton with models and seed data.
- **Completion:** Models validated by unit tests; `/health`/`/ready` work; indexes created.

## Phase 4 — Authentication & Authorization (≈2 wks)
- **Objectives:** Secure identity and access.
- **Tasks:** Owner/manager registration; login; JWT + refresh rotation; password reset; social login (Google first; Facebook, X behind flags); role and branch middleware; manager approval/invite endpoints; mobile auth flow and secure storage.
- **Dependencies:** Phase 3 (and mobile shell from 2).
- **Deliverables:** End-to-end auth in app; authz middleware with tests.
- **Completion:** Auth + isolation test suite passes (AU-*, MG-*); pending managers blocked.

## Phase 5 — Gym & Branch Management (≈1–2 wks)
- **Objectives:** Business and branch lifecycle.
- **Tasks:** Gym profile/settings; branch CRUD/status; manager assignment/removal; owner approval UI; branch switcher; replace mock services.
- **Dependencies:** Phase 4.
- **Deliverables:** Owner can create branches and onboard managers.
- **Completion:** Owner→invite→manager→approved→branch dashboard flow works; one-manager-per-branch enforced.

## Phase 6 — Member & Membership Management (≈2–3 wks)
- **Objectives:** Core member lifecycle.
- **Tasks:** Member CRUD, photo upload (Cloudinary), search/filters; plans CRUD; assign/renew/cancel; date calculation utilities; status job; expiring list; WhatsApp consent capture.
- **Dependencies:** Phase 5.
- **Deliverables:** Full member + membership flows in app.
- **Completion:** Date-rule fixtures pass; duplicate phone handling; expiry list accurate.

## Phase 7 — Attendance & Payments (≈2 wks)
- **Objectives:** Daily operations and money tracking.
- **Tasks:** Check-in/out and summaries; payments (full/partial), dues, refunds, receipts, idempotency; transactional membership totals; payment filters.
- **Dependencies:** Phase 6.
- **Deliverables:** Attendance and payment modules with receipts.
- **Completion:** Worked example in doc 12 reproduces; concurrency tests for receipts pass.

## Phase 8 — Trainers & Expenses (≈1–2 wks)
- **Objectives:** Staff and cost tracking.
- **Tasks:** Trainer CRUD/photo/schedule/assignment; expense CRUD, categories, summaries; optional salary records.
- **Dependencies:** Phase 6–7.
- **Deliverables:** Trainer and expense modules.
- **Completion:** Branch-scoped tests pass; expense totals feed summary endpoints.

## Phase 9 — WhatsApp Automation (≈2–3 wks)
- **Objectives:** Automated member communication.
- **Tasks:** Meta setup and template approval (start early — approval takes time); sender service; notification queue/retry; expiry and due jobs with dedupe; event-driven confirmations; webhook verification and status updates; opt-in/out handling; announcements; history UI.
- **Dependencies:** Phases 6–7; Meta account.
- **Deliverables:** Working reminders and confirmations on a test number.
- **Completion:** Job idempotency proven; statuses update via webhook; failure paths tested.

## Phase 10 — Analytics & PDF Reports (≈2 wks)
- **Objectives:** Insights for owners and managers.
- **Tasks:** Aggregation queries and indexes; owner overview/branch comparison; manager branch reports; monthly/yearly trends; charts in app; PDF service (decide library — Q15); role-scoped PDF export.
- **Dependencies:** Phases 7–8.
- **Deliverables:** Dashboards and downloadable PDFs.
- **Completion:** Numbers match doc 12 examples; manager cannot obtain consolidated data; PDF renders correctly.

## Phase 11 — Testing & Security (≈2 wks)
- **Objectives:** Harden and verify.
- **Tasks:** Fill test gaps per doc 14; E2E flows; load tests and index review; security checklist (doc 11 §11); dependency audit; audit logs [if approved]; accessibility pass; pilot with a real gym.
- **Dependencies:** Phases 1–10.
- **Deliverables:** Test reports, fixed defects, security sign-off.
- **Completion:** Exit criteria in doc 14 §6 met; no open high/critical issues.

## Phase 12 — Deployment & Release (≈1–2 wks)
- **Objectives:** Production launch.
- **Tasks:** Provision staging/production (doc 15); Atlas backups; monitoring/alerts; production WhatsApp number and templates; store listings, privacy policy; EAS builds; staged rollout; runbook and handover docs.
- **Dependencies:** Phase 11.
- **Deliverables:** Live backend, Android/iOS releases, `v1.0.0` tag.
- **Completion:** Production smoke test passes; backups/restore verified; monitoring live; first gym onboarded.

---

## Cross-Phase Practices

- Keep docs in sync: any API/schema change updates docs 06/08 in the same PR.
- Every phase includes tests for its authorization and tenant isolation.
- Demo + retrospective at the end of each phase.
- Future enhancements (doc 17) stay out of scope until after `v1.0.0`.
