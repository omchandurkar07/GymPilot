# 09 — Mobile App Architecture

Stack: React Native + Expo (SDK current at start of development) + TypeScript, Expo Router (file-based navigation).

## 1. Folder Structure

```
mobile/
  app/                         # Expo Router: every file = a route
    _layout.tsx                # root: providers, auth gate
    index.tsx                  # splash/redirect
    (auth)/
      _layout.tsx
      welcome.tsx
      role-select.tsx
      login.tsx
      register-owner.tsx
      register-manager.tsx
      register-social.tsx      # social account profile completion
      forgot-password.tsx
      reset-password.tsx
      pending-approval.tsx
    (owner)/
      _layout.tsx              # owner tab navigator
      (tabs)/home.tsx | branches.tsx | members.tsx | finance.tsx | more.tsx
      branches/[branchId]/...  # branch drill-down (reuses manager screens)
      managers/index.tsx | invite.tsx | requests.tsx | [userId].tsx
      reports/index.tsx | consolidated.tsx
      settings/business.tsx
    (manager)/
      _layout.tsx              # manager tab navigator
      (tabs)/home.tsx | members.tsx | attendance.tsx | payments.tsx | more.tsx
    (shared)/                  # screens used by both roles, parameterized by branchId
      members/[id].tsx | members/new.tsx | members/[id]/edit.tsx
      memberships/renew.tsx | plans/index.tsx | plans/new.tsx
      payments/new.tsx | payments/[id].tsx
      trainers/index.tsx | trainers/[id].tsx | trainers/new.tsx
      expenses/index.tsx | expenses/new.tsx
      whatsapp/index.tsx | whatsapp/announcement.tsx | whatsapp/history.tsx
      profile.tsx
  src/
    components/   # ui/ (Button, Card, Input...), forms/, charts/, lists/
    services/     # api client + per-module API functions
    hooks/        # useAuth, useBranch, useMembers (data hooks), useDebounce
    context/      # AuthContext, BranchContext (owner's selected branch), ThemeContext
    types/        # DTOs mirroring API (shared with backend if monorepo package)
    constants/    # colors, spacing, enums, routes
    utils/        # money (paise→₹), dates, validators, storage
  assets/         # fonts, icons, images
  app.config.js
  .env.example
```

`screens/` from the proposal is replaced by Expo Router's `app/` directory; heavy screen logic lives in `src/` hooks and components so route files stay thin.

## 2. Navigation

```mermaid
flowchart TD
  ROOT[Root layout + AuthContext] -->|no session| AUTH[(auth) stack]
  ROOT -->|owner| OWN[(owner) tabs + stacks]
  ROOT -->|manager active| MGR[(manager) tabs + stacks]
  ROOT -->|manager pending| PEND[pending-approval]
  OWN --> SH[(shared) screens]
  MGR --> SH
```

- **Auth gate** in root `_layout.tsx` redirects based on `AuthContext` (`loading | signedOut | owner | manager | managerPending`).
- **Owner vs Manager:** Owner tabs = Home/Branches/Members/Finance/More with a **branch switcher**; Manager tabs = Home/Members/Attendance/Payments/More with the branch fixed (no switcher).
- Shared screens receive `branchId` from context/route; for managers it is always their own branch, and the server re-verifies.
- Route guards: `(owner)` layout redirects non-owners; `(manager)` layout redirects non-managers. UI guards are convenience — **the API is the real enforcement**.

## 3. Authentication State & Token Storage

| Concern | Approach |
|---|---|
| Access token | In memory only (React state/ref) |
| Refresh token | `expo-secure-store` (Keychain / Keystore) |
| Boot | Read refresh token → `POST /auth/refresh` → set session → route by role |
| Refresh on 401 | API client interceptor: single-flight refresh, retry original request once; on failure → sign out |
| Logout | Call API, clear SecureStore + in-memory state + query cache |
| Biometric lock [R optional] | `expo-local-authentication` on app resume |
| Social login | OAuth authorization code + PKCE → backend exchange/verification → role-specific profile completion |

Never store tokens in AsyncStorage or logs.

## 4. API Communication

- `services/apiClient.ts`: single Axios/fetch wrapper with base URL from `EXPO_PUBLIC_API_URL`, auth header injection, refresh logic, timeout, request ID, error normalization to `ApiError {code, message, details}`.
- Per-module services: `authApi`, `memberApi`, `membershipApi`, `paymentApi`, ... returning typed DTOs.
- Data fetching/caching: **TanStack Query** [R] (stale-while-revalidate, pagination, optimistic updates for check-in). Query keys include `branchId`.
- Offline: v1 shows an offline banner and blocks writes; queued offline writes are [F].

## 5. Forms & Validation

React Hook Form + Zod [R]. Schemas mirror backend validators (phone E.164, password rules, amount > 0). Show inline field errors; map server `422 details[]` onto fields. Amounts entered in ₹ and converted to paise in `utils/money`.

## 6. Loading, Empty and Error States

| State | Component |
|---|---|
| Loading | Skeleton cards/lists; button spinners (disable to prevent double-submit) |
| Empty | Illustration-free message + primary action ("Add your first member") |
| Error | Inline retry card; toast for transient errors; full-screen for 401/maintenance |
| Offline | Top banner |
| Pull-to-refresh | All lists |

## 7. Reusable Components

`Screen`, `AppHeader`, `Card`, `StatCard`, `Button` (primary/secondary/destructive), `TextField`, `PhoneField`, `AmountField`, `Select`, `DateField`, `SearchBar`, `FilterChips`, `ListItem`, `Avatar` (member/trainer photo), `StatusBadge`, `EmptyState`, `ErrorState`, `Skeleton`, `BottomSheet`, `ConfirmDialog`, `BarChart/LineChart`, `ReceiptView`, `BranchSwitcher`.

## 8. Screen Catalogue

| # | Screen | Role | Route | Key elements |
|---|---|---|---|---|
| 1 | Splash | All | `/` | Logo, session check |
| 2 | Welcome | Public | `(auth)/welcome` | Login / Get started |
| 3 | Role selection | Public | `role-select` | Owner / Manager cards |
| 4 | Login | Public | `login` | Email/password, Google/Facebook/X, forgot |
| 5 | Owner registration | Public | `register-owner` | Personal + business form |
| 6 | Manager registration | Public | `register-manager` | Form + invite code or gym code + branch |
| 7 | Complete profile | Public | `complete-profile` | Missing fields after social login |
| 8 | Forgot / Reset password | Public | | Email → code/link |
| 9 | Pending approval | Manager | | Status, withdraw request, logout |
| 10 | Owner dashboard | Owner | `(owner)/home` | KPIs, branch comparison, pending requests |
| 11 | Branch list / detail / form | Owner | `branches/*` | Status toggle, assign manager |
| 12 | Managers list / invite / requests / detail | Owner | `managers/*` | Approve/reject |
| 13 | Manager dashboard | Manager | `(manager)/home` | Today's check-ins, expiring, dues |
| 14 | Member list | Both | `members` | Search, filters, status chips |
| 15 | Member registration / edit | Both | `members/new` | Photo, opt-in toggle |
| 16 | Member profile | Both | `members/[id]` | Tabs: Overview, Memberships, Payments, Attendance, Messages |
| 17 | Plans list / form | Both | `plans/*` | |
| 18 | Assign / renew membership | Both | `memberships/renew` | Plan picker, dates, initial payment |
| 19 | Attendance (check-in, history, summary) | Both | `attendance` | Search & tap check-in |
| 20 | Payments list / record / detail / receipt / refund | Both | `payments/*` | |
| 21 | Dues list | Both | | Send reminder action |
| 22 | Trainers list / detail / form / schedule / assign | Both | `trainers/*` | |
| 23 | Expenses list / form / summary | Both | `expenses/*` | |
| 24 | WhatsApp: templates, announcement, history | Both | `whatsapp/*` | Delivery status chips |
| 25 | Analytics dashboard | Owner (all) / Manager (branch) | `finance`, `reports/*` | Charts |
| 26 | Reports + PDF export | Both (scoped) | `reports/*` | Date range, share |
| 27 | Business settings | Owner | `settings/business` | Reminder days, toggles |
| 28 | Profile & settings | Both | `profile` | Change password, logout, sessions |

## 9. Quality & Tooling [R]

ESLint + Prettier, strict TypeScript, Jest + React Native Testing Library, Detox or Maestro for E2E, Sentry for crash reporting, EAS Build/Submit/Update.
