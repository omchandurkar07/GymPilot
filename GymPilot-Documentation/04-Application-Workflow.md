# 04 — Application Workflow

## 1. App Launch → Home

```mermaid
flowchart TD
  A[Splash screen] --> B{Valid session?<br/>refresh token in SecureStore}
  B -- Yes --> C{Role}
  C -- Owner --> D[Owner Dashboard]
  C -- Manager approved --> E[Manager Dashboard]
  C -- Manager pending --> F[Pending Approval screen]
  B -- No --> G[Welcome screen]
  G --> H[Login]
  G --> I[Role selection → Register]
```

Screens in the auth flow: Splash, Welcome, Role Selection, Login, Owner Registration, Manager Registration, Social-login completion, Forgot Password, Reset Password, Pending Approval.

## 2. Registration

### Owner registration

Inputs: full name, email, phone, password, gym business name, business address.

```mermaid
flowchart TD
  A[Welcome] --> B[Select role: Owner]
  B --> C[Enter owner + business details]
  C --> D[Client validation]
  D --> E[POST /auth/register/owner]
  E --> F{Email exists?}
  F -- Yes --> G[Show error 409]
  F -- No --> H[Create user role=owner + gym + hash password]
  H --> I[Issue access + refresh tokens]
  I --> J[Owner Dashboard → prompt: Create first branch]
```

### Manager registration

Inputs: full name, email, phone, password, gym business details (gym code or name), requested branch.

```mermaid
flowchart TD
  A[Select role: Manager] --> B{Has invite code?}
  B -- Yes --> C[Enter invite code + details]
  B -- No --> D[Enter gym code + requested branch + details]
  C --> E[POST /auth/register/manager]
  D --> E
  E --> F[Create user role=manager status=pending]
  F --> G{Invite code?}
  G -- Yes, valid & email/phone match --> H[Mark invitation awaiting owner confirmation or auto-approve per setting]
  G -- No --> I[Create managerInvitation type=request status=pending]
  H --> J[Pending Approval screen]
  I --> J
```

> **Critical rule:** knowing an owner's email or phone number grants nothing. Access is granted only by (a) a single-use invitation created by the owner, or (b) explicit owner approval of a request.

## 3. Login

```mermaid
flowchart TD
  A[Login screen] --> B{Method}
  B -- Email+password --> C[POST /auth/login]
  B -- Google/Facebook/X --> D[OAuth code + PKCE → POST /auth/social/:provider]
  C --> E{Credentials valid?}
  D --> E2{Token verified & account linked?}
  E -- No --> X[Error; count failed attempts; rate-limit]
  E2 -- No account --> R[Role selection → complete registration]
  E -- Yes --> F{User status}
  E2 -- Yes --> F
  F -- active owner --> O[Owner Dashboard]
  F -- active manager --> M[Manager Dashboard]
  F -- pending --> P[Pending Approval]
  F -- rejected/removed/suspended --> Z[Access denied message]
```

**Password recovery:** Forgot password → enter email → server emails a single-use, time-limited (e.g. 30 min) reset link/code (generic response whether or not the email exists) → set new password → all existing sessions revoked.

**Logout:** `POST /auth/logout` revokes the current refresh token; client clears SecureStore. "Log out everywhere" revokes all sessions.

**Session management:** access token ~15 min; refresh token rotates on each use; reuse of an old refresh token revokes the whole token family.

## 4. Manager Approval

```mermaid
flowchart TD
  A[Owner opens Managers → Requests] --> B[List pending requests]
  B --> C[Review name, contact, requested branch]
  C --> D{Decision}
  D -- Reject --> E[invitation=rejected; user=rejected; notify via email]
  D -- Approve --> F{Branch already has active manager?}
  F -- Yes --> G[Owner must remove current manager or choose another branch]
  F -- No --> H[Transaction: invitation=approved, user.status=active, user.branchId set, branch.managerId set]
  H --> I[Manager notified; next login opens Manager Dashboard]
```

Owner-initiated invitation: Owner → Managers → Invite → enter name/contact + branch → server creates `managerInvitations` doc with hashed code, expiry → owner shares link/code → manager registers with it → account is bound to that branch on acceptance.

## 5. Branch Creation

```mermaid
flowchart TD
  A[Owner → Branches → Add] --> B[Enter name, address, phone, timezone]
  B --> C[POST /branches]
  C --> D{Duplicate name in gym?}
  D -- Yes --> E[409 error]
  D -- No --> F[Create branch gymId=owner.gymId status=active]
  F --> G[Prompt: invite manager / add plans]
```

## 6. Member Registration

```mermaid
flowchart TD
  A[Members → Add] --> B[Enter details + optional photo]
  B --> C[Capture WhatsApp opt-in and source]
  C --> D[POST /branches/:id/members]
  D --> E{Phone exists in branch?}
  E -- Yes --> F[Show existing member / error]
  E -- No --> G[Upload photo to Cloudinary]
  G --> H[Save member]
  H --> I[Prompt: assign membership plan?]
  I --> J[Membership + first payment flow]
```

## 7. Membership Renewal

```mermaid
flowchart TD
  A[Member profile → Renew] --> B[Select plan]
  B --> C[Server computes start date]
  C --> D{Current membership still active?}
  D -- Yes --> E[Start = current end date + 1 day]
  D -- No --> F[Start = chosen date default today]
  E --> G[End date from duration; price snapshot]
  F --> G
  G --> H[Create membership]
  H --> I[Optionally record payment now]
  I --> J[Queue confirmation WhatsApp if opted in]
```

## 8. Payment Recording

```mermaid
flowchart TD
  A[Member / Membership → Add payment] --> B[Enter amount, method, date, reference]
  B --> C{amount > 0 AND ≤ amount due?}
  C -- No --> D[422 error]
  C -- Yes --> E[Transaction: insert payment, update membership paid/due/paymentStatus]
  E --> F[Generate receipt no.]
  F --> G[Queue payment confirmation WhatsApp]
  G --> H[Show receipt]
```

Refund: Payment detail → Refund → amount ≤ refundable → insert `type: refund` payment entry → recalculate.

## 9. Attendance Recording

```mermaid
flowchart TD
  A[Attendance → Check-in] --> B[Search member by name/phone]
  B --> C{Active membership?}
  C -- Yes --> D[POST check-in]
  C -- No --> E[Warn: expired/none; manager may override with reason]
  E --> D
  D --> F{Open visit today?}
  F -- Yes --> G[Show already checked in → offer check-out]
  F -- No --> H[Save attendance record]
  H --> I[Optional later: check-out]
```

## 10. WhatsApp Notification

```mermaid
flowchart TD
  T[Trigger: scheduled job OR payment event OR manual announcement] --> A[Select recipients]
  A --> B{Member opted in?}
  B -- No --> X[Skip; log reason]
  B -- Yes --> C[Pick approved template + fill variables]
  C --> D[Create notification status=queued]
  D --> E[POST to WhatsApp Cloud API]
  E --> F{Accepted?}
  F -- Yes --> G[status=sent; store waMessageId]
  F -- Transient error --> H[retry with backoff up to N]
  F -- Permanent error --> I[status=failed + error code]
  G --> J[Webhook: delivered / read / failed → update status]
```

## 11. Report Generation

```mermaid
flowchart TD
  A[Reports → choose type, branch, date range] --> B{Role}
  B -- Manager --> C[Force branchId = own branch]
  B -- Owner --> D[Any branch or all branches]
  C --> E[GET report data]
  D --> E
  E --> F[Aggregate: revenue, refunds, expenses, members, attendance]
  F --> G{Export PDF?}
  G -- No --> H[Render charts/tables in app]
  G -- Yes --> I[POST /reports/pdf → PDF service]
  I --> J[Download / share PDF]
```

## 12. Owner Dashboard (navigation)

Bottom tabs: **Home · Branches · Members · Finance · More**.

| Tab | Content |
|---|---|
| Home | Business KPIs (members, revenue this month, expenses, profit), branch comparison, expiring soon, pending manager requests |
| Branches | Branch list, create/edit, activate/deactivate, assign manager, branch drill-down (acts as the manager view for that branch) |
| Members | Cross-branch member search with branch filter |
| Finance | Payments, expenses, revenue/profit reports, PDF |
| More | Managers & invitations, WhatsApp, business settings, profile, logout |

## 13. Manager Dashboard (navigation)

Bottom tabs: **Home · Members · Attendance · Payments · More**.

| Tab | Content |
|---|---|
| Home | Today's check-ins, expiring memberships, dues, revenue this month |
| Members | List, add, profile, memberships, renewal |
| Attendance | Check-in/out, history |
| Payments | Record payments, dues, receipts |
| More | Plans, trainers, expenses, WhatsApp, branch reports, profile, logout |
