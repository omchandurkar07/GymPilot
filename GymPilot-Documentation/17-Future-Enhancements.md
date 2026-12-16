# 17 — Future Enhancements

> **Everything in this document is [Future]. None of it is part of the first release.** Items are ideas for later evaluation, with design notes so the first-release architecture doesn't block them.

| # | Enhancement | Description | Architecture hooks already in v1 |
|---|---|---|---|
| 1 | QR attendance | Member shows a QR (sent via WhatsApp) or scans a branch QR; instant check-in | `attendance.source` supports `qr`; signed, short-lived QR payloads; member ID never exposed in plain form |
| 2 | Payment gateway integration | Online payment links (UPI/cards) sent via WhatsApp; auto-reconciliation via gateway webhooks | `payments.method`, `reference`, append-only ledger; add `gatewayTxnId`, `status` states |
| 3 | AI-powered business insights | Natural-language summaries ("Baner revenue dipped 12% — fewer renewals") | Clean aggregations & report endpoints; requires data privacy review |
| 4 | Automated renewal predictions | Predict likelihood of renewal from attendance/payment patterns; prioritize outreach | `attendance`, `memberships.renewalOf` history |
| 5 | Trainer performance analytics | Retention/attendance of assigned members, session counts | `members.trainerId`, attendance data |
| 6 | Equipment management | Asset register, maintenance schedules, downtime | New `equipment` collection scoped by `gymId`/`branchId` |
| 7 | Gym inventory | Supplements/merchandise stock and sales | New `inventoryItems`, `sales`; ties into expenses/revenue |
| 8 | Fitness progress tracking | Measurements, workout plans, goals (would likely require a member-facing channel) | Member profile extensible; privacy/health-data considerations |
| 9 | Multi-language support | App UI and WhatsApp templates in Hindi, Marathi, etc. | `notifications.language`, template naming per language; i18n library in mobile |
| 10 | Advanced notifications | Birthday wishes, inactivity nudges, push notifications for owners/managers, in-app notification center | `notifications` model extensible; Expo push tokens on `users` |

## Other Ideas to Evaluate Later

- Web admin dashboard for owners.
- Co-owner/multi-owner and finer permission roles (receptionist, accountant).
- Gym-wide membership plans valid across branches (with inter-branch attendance).
- Subscription billing for GymPilot itself (SaaS plans) [Q11].
- Offline-first mode with sync queue.
- Data export/import (CSV) for onboarding existing gyms.
- GST invoicing and accounting export (Tally/Zoho).
- Member self-service via WhatsApp chatbot (balance, expiry).

## Guardrails

Future items require: PRD update, security/privacy review, schema migration plan, and explicit approval before moving to the roadmap.
