# 15 — Deployment Guide

No specific paid hosting provider has been selected. This guide is provider-neutral; options are labelled **[Recommended]** or **[Optional]**.

## 1. Environments

| | Development | Staging | Production |
|---|---|---|---|
| Purpose | Local building/debugging | Pre-release verification, UAT | Real customers |
| Backend | Local `npm run dev` | Hosted, production-like | Hosted, ≥ 2 instances behind load balancer [R] |
| Database | Local MongoDB or free Atlas cluster | Separate Atlas cluster | Atlas replica set (M10+ [R]) with backups |
| Cloudinary | Dev folder/product environment | Staging environment | Production environment |
| WhatsApp | Meta test number, test recipients | Test number or low-volume real number | Verified business number |
| OAuth apps | Dev credentials | Staging credentials | Production credentials |
| Mobile build | Expo Go / dev client | Internal distribution (EAS preview) | Store release |
| Data | Seed/fake | Anonymized/fake | Real |
| Secrets | `.env` (local, git-ignored) | Host secret manager | Host secret manager (separate values) |

Never point staging/dev at production data or credentials.

## 2. Backend Hosting

Requirements: Node.js LTS, HTTPS termination, environment-variable secrets, ability to run a long-lived process (for jobs), health checks, log access, horizontal scaling.

Options [R: choose later]: a PaaS (container or Node runtime), a managed container service, or a VPS with a reverse proxy. Run jobs either in-process with a distributed lock, or as a separate **worker** process/service [Recommended as scale grows].

Deployment pipeline: GitHub Actions → test → build → deploy to staging automatically on `develop`/`main`; production on tagged release with manual approval.

Process checklist: `NODE_ENV=production`, graceful shutdown, `/health` + `/ready`, trust proxy configured for rate limiting, request size limits.

## 3. MongoDB Atlas

1. Create separate projects/clusters per environment.
2. Production: dedicated replica-set cluster; enable continuous backups (point-in-time).
3. Network: IP allow-list/private networking to backend only; no `0.0.0.0/0` in production.
4. Users: least-privilege DB users per environment.
5. Create indexes via migration script (`syncIndexes` in controlled step, not blindly at runtime in prod).
6. Enable alerts (connections, slow queries, disk).
7. Staging restore drill each quarter.

## 4. Cloudinary

Separate environments/folders; upload presets with size/type limits; folder convention `gympilot/{env}/{gymId}/{members|trainers|logos|receipts}`; consider authenticated/private delivery for member photos; set usage alerts.

## 5. WhatsApp Business Configuration

1. Create Meta app with WhatsApp product; link to a verified Meta Business account.
2. Register the production phone number (cannot be simultaneously used in the consumer app unless migrated per Meta rules).
3. Create and get approval for all templates (doc 13) — allow days for review.
4. Configure webhook URL `https://api.<domain>/api/v1/webhooks/whatsapp` + verify token; subscribe to `messages` and status fields.
5. Store system-user token and app secret as production secrets.
6. Validate messaging limits/quality rating; ramp volume gradually.

## 6. Environment Variables

See doc 07 §6. Keep a master matrix (variable × environment) in the private repo wiki without values. Rotate secrets on schedule and on suspected exposure.

## 7. Mobile Builds & Release

Tooling: **EAS Build / EAS Submit / EAS Update** [R].

| Step | Android | iOS |
|---|---|---|
| Accounts | Google Play Console | Apple Developer Program (paid annual) |
| Identifiers | `applicationId` e.g. `com.<company>.gympilot` | Bundle ID |
| Build | EAS Build → AAB | EAS Build → IPA (managed credentials) |
| Internal testing | Internal/closed testing track | TestFlight |
| Store assets | Icon, screenshots, description, privacy policy URL, data-safety form | Same + App Privacy details, review notes with a demo owner/manager account |
| Release | Staged rollout | Phased release |
| OTA | EAS Update for JS-only fixes (policy-compliant) | Same |

Versioning: semantic version (`1.0.0`) + build numbers; tag matches release; config uses env-specific `EXPO_PUBLIC_API_URL`. App stores require a privacy policy and account-deletion path [R].

## 8. Monitoring, Logging, Alerting

| Area | Recommendation |
|---|---|
| Errors | Sentry (backend + mobile) |
| Uptime | External pinger on `/health` |
| Logs | Structured JSON shipped to a log service; retention 30–90 days |
| Metrics | Request rate/latency/error rate; job success/duration; WhatsApp send success; DB slow queries |
| Alerts | 5xx spike, job failure, webhook failures, WhatsApp token invalid, Atlas alerts |
| Dashboards | Per-environment |

## 9. Backups & Disaster Recovery

- MongoDB: PITR + daily snapshots; documented restore runbook; RPO ≤ 15 min, RTO ≤ 4 h [R].
- Config/secrets: documented in secret manager with recovery owner.
- Cloudinary: asset backup option or periodic export.
- Quarterly restore test recorded.

## 10. Release Checklist

- [ ] Staging UAT sign-off
- [ ] Migrations/indexes applied
- [ ] Security checklist (doc 11 §11)
- [ ] Templates approved; webhook verified
- [ ] Backups verified
- [ ] Monitoring/alerts active
- [ ] Store listings ready
- [ ] Rollback plan (previous backend image; mobile staged rollout halt)
