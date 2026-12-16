# 10 — UI/UX Guidelines

## 1. Design Direction [Confirmed]

Professional · modern · minimal · light theme · white/light-grey backgrounds · blue primary · dark charcoal text · clean cards · simple navigation · easy-to-read dashboards. No generated images unless requested.

## 2. Design Tokens [Recommended values]

| Token | Value | Use |
|---|---|---|
| `primary` | `#2563EB` | Buttons, active tab, links |
| `primaryDark` | `#1D4ED8` | Pressed state |
| `primarySoft` | `#EFF4FF` | Selected chips, highlights |
| `bg` | `#F6F7F9` | App background |
| `surface` | `#FFFFFF` | Cards, sheets |
| `border` | `#E5E7EB` | Dividers, inputs |
| `text` | `#1F2937` | Primary text (charcoal) |
| `textMuted` | `#6B7280` | Secondary text |
| `success` | `#16A34A` | Paid, active |
| `warning` | `#F59E0B` | Expiring, partial |
| `danger` | `#DC2626` | Expired, failed, destructive |

Typography: Inter (or system font). Sizes: Title 24/700, Heading 18/600, Body 15/400, Caption 12/400. Spacing scale 4-8-12-16-24-32. Radius 12 (cards), 10 (inputs/buttons). Elevation: 1-level soft shadow or 1px border, not both. Touch targets ≥ 44 px. Contrast ≥ WCAG AA (charcoal on white ≈ 14:1; white on `#2563EB` ≈ 5.2:1).

## 3. Components

- **Cards** with 16 px padding; KPI `StatCard` = label, big number, delta chip.
- **Status badges:** Active (green), Expiring ≤7d (amber), Expired (red), Partial (amber), Paid (green), Unpaid (red), Archived (grey).
- **Primary action** = one filled blue button per screen; secondary = outline.
- **Money** always `₹12,500` with Indian digit grouping (₹1,25,000) via `Intl.NumberFormat('en-IN')`.
- **Dates** `12 Jan 2026`; relative text for expiry ("in 3 days").

## 4. Navigation Differences

| | Owner | Manager |
|---|---|---|
| Tabs | Home · Branches · Members · Finance · More | Home · Members · Attendance · Payments · More |
| Scope control | Branch switcher (All / specific) in header | None — branch name shown, fixed |
| Home | Consolidated KPIs + branch comparison + pending manager requests | Today's operations |
| Extra | Managers, Business settings, consolidated PDF | Plans, Trainers, Expenses, WhatsApp under More |
| Owner drilling into a branch | Reuses the manager screens with the chosen `branchId` | — |

## 5. Screen Designs (wireframe descriptions)

**Splash:** centered logo on white, subtle spinner.
**Welcome:** logo, one-line value prop, `Log in` (primary), `Get started` (outline).
**Login:** email, password (show/hide), `Forgot password?`, primary `Log in`, divider "or", three provider buttons (Google, Facebook, X), link to register.
**Owner registration:** stepper — 1 Personal (name, email, phone, password) → 2 Business (name, address) → submit. Inline validation.
**Manager registration:** personal details; toggle "I have an invite code" → code field, else gym code + branch picker; info note: "Your owner must approve you before you can log in."
**Owner dashboard:** greeting; 2×2 KPI cards (Active members, Revenue (month), Expenses, Profit); branch comparison bar chart; "Expiring soon" list; banner "2 manager requests" if pending.
**Manager dashboard:** today's check-ins counter, expiring this week, dues total, quick actions (Add member, Check-in, Record payment).
**Branch management:** list cards (name, city, manager, status switch, member count); FAB `Add branch`.
**Member list:** search bar, filter chips (Active/Expiring/Expired/Archived), list items with avatar, name, plan + expiry badge; FAB add.
**Member registration:** photo picker, fields grouped (Basic, Contact, Optional), WhatsApp consent checkbox with plain text on what messages will be sent.
**Member profile:** header (photo, name, phone, status), quick actions (Renew, Add payment, Check-in, Message), tabs (Overview, Memberships, Payments, Attendance, Messages).
**Membership management:** plan chooser cards (name, duration, price), date pickers, computed end date preview, optional initial payment.
**Attendance:** search-to-check-in with big result rows; today's list with times; calendar view for history.
**Payments:** summary strip (Collected / Dues), list with method icons; record sheet: amount (with "pay full due" shortcut), method, reference; receipt view with share.
**Expenses:** monthly total, category breakdown bar, list; add form.
**Trainers:** cards with photo, specialization, assigned count; detail with schedule grid.
**WhatsApp:** tabs Templates / Announcement / History; announcement composer picks template + audience preview ("42 will receive, 5 skipped – no opt-in"); history rows with status chips (queued/sent/delivered/read/failed) and Retry.
**Analytics:** date-range picker, KPI row, line (revenue vs expenses), bar (branch comparison — owner), donut (payment methods).
**Reports:** type list, filters, `Preview` and `Export PDF`.
**Profile & settings:** details, change password, active sessions, logout, (owner) business settings.

## 6. Interaction Principles

1. Fewest taps for frequent tasks (check-in, payment).
2. Destructive actions need confirmation with consequence text (archive, remove manager, refund).
3. Never lose typed form data on error.
4. Immediate feedback (skeletons, optimistic check-in with rollback).
5. Plain language; no jargon like "ledger" in UI.
6. Accessibility: dynamic type support, screen-reader labels, not relying on colour alone (badges carry text).

## 7. Empty / Error Copy Examples

- No members: "No members yet. Add your first member to start tracking memberships."
- Manager pending: "Waiting for your gym owner to approve your access."
- Forbidden: "You don't have access to this branch."
