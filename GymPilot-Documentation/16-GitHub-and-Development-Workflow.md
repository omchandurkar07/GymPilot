# 16 — GitHub & Development Workflow

## 1. Repository Strategy

One **private** GitHub repository (monorepo) containing mobile, backend and docs. Keeps API contracts, types and docs in sync and simplifies PRs that span both sides.

```
gympilot/
├── backend/            # Node/Express
├── mobile/             # Expo app
├── docs/               # GymPilot-Documentation (this package)
├── packages/           # optional shared: types, validation schemas [R]
├── .github/
│   ├── workflows/      # ci-backend.yml, ci-mobile.yml, deploy-*.yml
│   ├── pull_request_template.md
│   └── CODEOWNERS
├── .gitignore
├── .editorconfig
└── README.md
```

Each of `backend/` and `mobile/` has its own `package.json` (and lockfile). Optional npm/pnpm workspaces for shared packages. CI uses path filters so backend-only changes don't build mobile.

## 2. README.md (root)

Project summary, stack, folder map, prerequisites, setup steps, scripts, link to `docs/`, contribution notes, licence/ownership statement ("Proprietary — all rights reserved").

## 3. .gitignore (essentials)

```
node_modules/
.env
.env.*
!.env.example
dist/
build/
coverage/
.expo/
.expo-shared/
*.log
.DS_Store
*.jks
*.p8
*.p12
*.key
*.mobileprovision
ios/Pods/
android/.gradle/
.vscode/*
!.vscode/extensions.json
```

## 4. Branching Strategy [Recommended]

Simple trunk-based flow with a protected `main` and a `develop` integration branch:

```mermaid
gitGraph
  commit id: "init"
  branch develop
  checkout develop
  commit id: "setup"
  branch feature/auth-login
  commit id: "login api"
  commit id: "login screen"
  checkout develop
  merge feature/auth-login
  branch feature/members
  commit id: "members"
  checkout develop
  merge feature/members
  checkout main
  merge develop tag: "v0.1.0"
```

| Branch | Purpose |
|---|---|
| `main` | Production-ready; tagged releases; protected |
| `develop` | Integration/staging |
| `feature/<scope>-<short-desc>` | New work, e.g. `feature/backend-payments` |
| `fix/<desc>` | Bug fixes |
| `hotfix/<desc>` | Urgent production fix from `main`, merged back to both |
| `docs/<desc>`, `chore/<desc>` | Docs/maintenance |

Solo developer may collapse to `main` + feature branches while keeping PR habits.

## 5. Commit Conventions

Conventional Commits: `<type>(<scope>): <summary>`

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`. Scopes: `auth`, `branches`, `members`, `memberships`, `attendance`, `payments`, `trainers`, `expenses`, `whatsapp`, `reports`, `mobile`, `backend`, `db`, `docs`.

Examples:
- `feat(payments): add partial payment recording endpoint`
- `fix(auth): revoke token family on refresh reuse`
- `docs(api): document manager approval endpoints`

Imperative mood, ≤ 72 chars; body explains *why*; reference issues (`Closes #42`).

## 6. Pull Requests

1. Branch from `develop`; keep PRs small and focused.
2. Open PR with template: summary, linked issue, screenshots (mobile), testing done, docs updated?, security/tenant-isolation considerations checked.
3. CI must pass (lint, types, tests).
4. At least one review (self-review checklist if solo); squash-merge to keep history clean.
5. Delete branch after merge.

PR checklist highlights: no secrets; new endpoints have authz + tenant tests; schema changes include index/migration notes; API docs updated.

## 7. Protecting Environment Variables & Secrets

- `.env` never committed; `.env.example` with placeholders only.
- Enable GitHub **secret scanning** and **push protection**; use GitHub Actions **encrypted secrets/environments**.
- If a secret leaks: rotate immediately (history rewrite is not enough).
- Mobile `EXPO_PUBLIC_*` variables are public by design — no secrets.
- Signing keys/keystores stored in EAS credentials or a secure vault, not in the repo.

## 8. GitHub Collaboration

- Branch protection on `main`/`develop`: required PRs, status checks, no force-push.
- Issues + Projects board mapped to roadmap phases (doc 18); labels: `backend`, `mobile`, `bug`, `security`, `phase-N`.
- `CODEOWNERS` for sensitive areas (auth, payments, tenant middleware).
- Dependabot for npm updates; weekly review.
- Private repo; invite collaborators with least privilege (Write, not Admin).

## 9. Release Tags & Versioning

Semantic Versioning: `vMAJOR.MINOR.PATCH` (e.g. `v1.0.0`). Pre-release: `v0.x` during development and `-rc.1` for release candidates. Tag on `main` after merging `develop`; create a GitHub Release with changelog (generated from Conventional Commits). Mobile build numbers increment independently of the tag.

## 10. Local Development Quickstart (planned)

```
git clone <private-repo-url> && cd gympilot
cp backend/.env.example backend/.env      # fill values
cp mobile/.env.example mobile/.env
cd backend && npm install && npm run dev
cd ../mobile && npm install && npx expo start
```

Postman collection stored in `docs/postman/` (with environment templates containing no secrets).
