# GymPilot

> Multi-branch gym management for owners and managers, with automated WhatsApp communication for members.

**Status:** Implementation started (v0.9). The Expo mobile app and web app share owner/manager authentication, streamlined owner signup and profile completion, a complete owner profile, branch management, manager approval, live member management with membership assignment and payment collection, membership plan administration, global search, monthly/yearly reports, and a manager-only assigned-branch screen. Dashboard and report metrics are generated from each gym's live data.

---

## 1. Introduction

GymPilot is a mobile-first SaaS platform that lets a gym business run one or many branches from a single app. Gym **owners** get a consolidated view of the business; gym **managers** run day-to-day operations for exactly one branch. Gym **members never use the app** — they are contacted through WhatsApp.

## 2. Problem Statement

Small and mid-sized gym businesses typically run on paper registers, spreadsheets and memory. This causes:

- Missed membership renewals and lost revenue.
- No reliable record of who paid what, and who still owes money.
- No consolidated view across branches.
- Manual, inconsistent reminders to members.
- Weak control over what branch staff can see or change.

## 3. Objectives

1. Simplify gym operations.
2. Manage multiple branches from one platform.
3. Centralize member information.
4. Track memberships and renewals.
5. Manage attendance.
6. Track payments and expenses.
7. Manage trainers.
8. Automate WhatsApp communications.
9. Generate financial and operational reports.
10. Give owners centralized analytics.

## 4. Main Features (First Release)

| Area | Highlights |
|---|---|
| Auth | Email/password, Google, Facebook, X sign-in; JWT access + refresh sessions |
| Business & branches | One gym business, many branches, activate/deactivate, one primary manager per branch |
| Manager onboarding | Owner invitation or access request, always owner-approved |
| Members | Register, edit, archive, photo, search/filter, history |
| Memberships | Monthly, quarterly, half-yearly, yearly, custom plans; renewals; expiry tracking |
| Attendance | Daily check-in (check-out optional), history, monthly stats |
| Payments | Cash, UPI, card, bank transfer; partial payments, dues, refunds, receipts |
| Trainers | Profiles, specialization, schedules, member assignment |
| Expenses | Categorized, branch-scoped |
| WhatsApp | Expiry/due reminders, confirmations, announcements, delivery status |
| Reports | Owner consolidated + per-branch; manager branch-only; PDF export |

## 5. Technology Stack

| Component | Technology |
|---|---|
| Mobile app | React Native + Expo, TypeScript |
| Backend | Node.js + Express.js |
| Database | MongoDB + Mongoose |
| Authentication | JWT (+ Google, Facebook, X) |
| Image storage | Cloudinary |
| Messaging | WhatsApp Business Cloud API |
| PDF | Node.js PDF library (see doc 12/03) |
| Background jobs | Node.js scheduler/job system |
| API testing | Postman |
| VCS | Git + GitHub (private repo) |
| Editor | Visual Studio Code |

## 6. Architecture Overview

```mermaid
flowchart LR
  A[Mobile App<br/>React Native + Expo] -- HTTPS / REST / JWT --> B[Express API]
  B --> C[(MongoDB)]
  B --> D[Cloudinary]
  B --> E[WhatsApp Cloud API]
  E -- webhooks --> B
  F[Job Scheduler] --> B
  B --> G[PDF Service]
```

The mobile app **never** talks to MongoDB directly. See [03-System-Architecture.md](GymPilot-Documentation/03-System-Architecture.md).

## 7. Planned Repository Structure

```
gympilot/
├── backend/        # Express API (see 07)
├── mobile/         # Expo app (see 09)
├── GymPilot-Documentation/ # Product and technical documentation
├── .github/
├── .gitignore
└── README.md
```

## 8. Current Development Setup

The mobile app is the first implementation milestone. From the `mobile/` directory:

```bash
npm install
npx expo start
```

Start the backend first. The Home dashboard still shows labeled sample metrics; branch locations and manager approval requests use the API.

## 9. Start the Backend

From PowerShell at the repository root:

```powershell
Set-Location .\backend
Copy-Item .env.example .env
npm install
npm run dev
```

Set `MONGODB_URI` in `backend/.env` to your MongoDB connection string. The API starts without a database, but `/ready` returns `503` until MongoDB connects. Verify it at `http://localhost:3000/health`; run backend checks with `npm test`.

With a local MongoDB running, add sample records using `npm run seed:demo` from `backend/`. Password recovery and social sign-in require provider configuration; setup details are in the [mobile guide](mobile/README.md) and [backend guide](backend/README.md).

Details: [15-Deployment-Guide.md](GymPilot-Documentation/15-Deployment-Guide.md), [16-GitHub-and-Development-Workflow.md](GymPilot-Documentation/16-GitHub-and-Development-Workflow.md).

## 10. Documentation Index

| # | Document | Purpose |
|---|---|---|
| 01 | [Project Overview](GymPilot-Documentation/01-Project-Overview.md) | Vision, users, scope, glossary, conventions |
| 02 | [Product Requirements (PRD)](GymPilot-Documentation/02-Product-Requirements-PRD.md) | Feature-by-feature requirements, open questions |
| 03 | [System Architecture](GymPilot-Documentation/03-System-Architecture.md) | Components, request lifecycle, integrations |
| 04 | [Application Workflow](GymPilot-Documentation/04-Application-Workflow.md) | User flows and Mermaid flowcharts |
| 05 | [Database Architecture](GymPilot-Documentation/05-Database-Architecture.md) | Multi-tenancy, relationships, indexing |
| 06 | [Database Schemas](GymPilot-Documentation/06-Database-Schemas.md) | All 13 collections in detail |
| 07 | [Backend Architecture](GymPilot-Documentation/07-Backend-Architecture.md) | Folder structure, middleware, layers |
| 08 | [API Documentation](GymPilot-Documentation/08-API-Documentation.md) | Endpoint catalogue |
| 09 | [Mobile App Architecture](GymPilot-Documentation/09-Mobile-App-Architecture.md) | Expo Router structure, screens |
| 10 | [UI/UX Guidelines](GymPilot-Documentation/10-UI-UX-Guidelines.md) | Visual system and screen design |
| 11 | [Authentication & Security](GymPilot-Documentation/11-Authentication-and-Security.md) | Auth, authorization, hardening |
| 12 | [Business Logic & Calculations](GymPilot-Documentation/12-Business-Logic-and-Calculations.md) | Financial and reporting rules |
| 13 | [WhatsApp Automation](GymPilot-Documentation/13-WhatsApp-Automation.md) | Templates, jobs, webhooks |
| 14 | [Testing Strategy](GymPilot-Documentation/14-Testing-Strategy.md) | Unit, integration, E2E |
| 15 | [Deployment Guide](GymPilot-Documentation/15-Deployment-Guide.md) | Environments and release |
| 16 | [GitHub & Dev Workflow](GymPilot-Documentation/16-GitHub-and-Development-Workflow.md) | Git, branching, PRs |
| 17 | [Future Enhancements](GymPilot-Documentation/17-Future-Enhancements.md) | Post-release ideas (not committed) |
| 18 | [Development Roadmap](GymPilot-Documentation/18-Development-Roadmap.md) | 12 phases |

## 11. Document Conventions

Every statement is tagged where it matters:

- **[Confirmed]** — stated in the original requirements.
- **[Recommended]** — a suggestion by the documentation author; needs approval.
- **[Future]** — not part of the first release.
- **[Open Question]** — unresolved; see the list in doc 02 §12.

## 12. Development Status

| Item | Status |
|---|---|
| Requirements | Drafted (open questions pending) |
| Architecture | Drafted |
| Database design | Drafted |
| UI design | Guidelines drafted; initial owner dashboard and branch overview implemented |
| Mobile app | Expo mobile and web owner dashboard, profile management, branch creation, live member management, membership assignment, payment collection, plan administration, role-based auth, manager approval, and assigned-branch view |
| Backend | Express API, MongoDB readiness, local demo seed, owner/manager auth, branch and approval APIs |
| Authentication | Email/password and Google/Facebook/X authorization-code sign-in; provider apps required |
| Password recovery | SMTP required; social-only accounts can set a password through the reset flow |
| Business operations | Remaining gym-management APIs are not implemented |
