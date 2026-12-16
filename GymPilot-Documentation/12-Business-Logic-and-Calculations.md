# 12 — Business Logic & Calculations

All money is stored in **paise** (integer). Examples below use ₹ for readability. Dates are evaluated in the **branch's timezone**.

## 1. Core Principle

> **Sales ≠ Collections.** Selling a ₹4,500 membership does not mean ₹4,500 was received.

GymPilot's **revenue reports are cash-basis**: revenue = money actually received, net of refunds, in the period when it was received (`payments.paidAt`). Membership sales are reported separately as "billed value". [Recommended; confirm — Q-Accounting below]

## 2. Definitions

| Term | Definition | Source |
|---|---|---|
| Membership price | List price of the plan at purchase (`priceAtPurchase`) | `memberships` |
| Discount | Reduction agreed at sale | `memberships.discount` |
| Net price (billed) | `priceAtPurchase − discount` | `memberships.netPrice` |
| Amount paid | Σ payments − Σ refunds for that membership | `payments` |
| Amount due | `max(netPrice − amountPaid, 0)` | derived |
| Payment status | `unpaid` (paid=0), `partial` (0<paid<net), `paid` (paid≥net) | derived |
| Collected revenue (period) | Σ payment amounts − Σ refund amounts where `paidAt` in period | `payments` |
| Gross collections | Σ payment amounts only | `payments` |
| Refunds (period) | Σ refund amounts where `paidAt` in period | `payments` |
| Pending payments (outstanding) | Σ `amountDue` over non-cancelled memberships (as of a date) | `memberships` |
| Total expenses | Σ `amount` of active expenses where `expenseDate` in period | `expenses` |
| Operating profit | Collected revenue − Total expenses | derived |

## 3. Worked Example

Member buys a Quarterly plan (list ₹4,500, discount ₹500) on 12 Jan.

| Date | Event | Amount |
|---|---|---|
| 12 Jan | Payment (UPI) | ₹2,000 |
| 05 Feb | Payment (cash) | ₹1,500 |
| 20 Feb | Refund (partial, reason: freeze) | ₹300 |

- Net price = 4,500 − 500 = **₹4,000**
- Amount paid = 2,000 + 1,500 − 300 = **₹3,200**; Amount due = **₹800**; status = `partial`
- **January** collected revenue = ₹2,000; **February** = 1,500 − 300 = ₹1,200
- Billed (sales) value in **January** = ₹4,000 (shown under "Membership sales", not revenue)
- Pending as of 28 Feb = ₹800

## 4. Date Ranges

- Ranges are inclusive start, exclusive end in branch-local time converted to UTC: e.g. March 2026 IST = `[2026-02-28T18:30Z, 2026-03-31T18:30Z)`.
- Consolidated owner reports across branches with different timezones: each branch evaluated in its own timezone for the same local calendar range.
- Attendance and expiry use `localDate`/inclusive end dates.

## 5. Membership Date Rules

- Month-based plans: `endDate = (startDate + N calendar months, clamped to the last day of the target month) − 1 day`. Examples: 12 Jan + 3 months → 12 Apr − 1 = **11 Apr**; 31 Jan + 1 month → 28 Feb (clamped) − 1 = **27 Feb**. Implement with fixtures for month-end and leap years.
- Custom: `endDate = startDate + N days − 1 day`.
- A membership is `active` when `startDate ≤ today ≤ endDate`; `upcoming` if start in future; `expired` after `endDate`; `cancelled` manually.
- Renewal when current membership still active: new `startDate = currentEnd + 1 day`; otherwise chosen date (default today).
- **Expiring** = active with `endDate` within N days (default 7) inclusive of today.

## 6. Member Counts

| Metric | Rule |
|---|---|
| Total members | Members not archived (optionally including archived toggle) |
| Active members | Members with a membership `active` on the report date |
| Inactive members | Non-archived members without an active membership (expired/none/upcoming) |
| New members | `joiningDate` in period (or `createdAt`) |
| Renewals | Memberships created in period with `renewalOf` set |
| New memberships (sales) | Memberships created in period (count & billed value) |
| Churned (optional) | Members whose last active membership ended in period with no renewal within grace days |

Example: 200 members, 150 with active memberships, 10 archived → Active 150; Inactive 40; Total 190.

## 7. Attendance Percentage

For a member over a month: `attendedDays / expectedDays × 100`, where `expectedDays` = number of days the member held an active membership during that month (excluding branch closure days [R]).
Branch average attendance: `Σ distinct member-days attended / Σ member active-days × 100`.
Example: member active all 30 days, attended 18 → **60%**.

## 8. Refunds

- Refund entry reduces collected revenue in the period of the refund (not the original payment period).
- Refund ≤ amount paid on that membership minus prior refunds.
- Refunds do not automatically cancel or shorten a membership; cancellation is a separate action.

## 9. Branch Performance

Per branch for a period: collected revenue, expenses, profit, margin `profit / revenue × 100` (n/a if revenue 0), active members, new members, renewals, renewal rate = `renewals / memberships ended in period × 100`, average attendance, outstanding dues.

Branch comparison example (March):

| Branch | Revenue | Expenses | Profit | Margin |
|---|---|---|---|---|
| Kothrud | ₹3,20,000 | ₹2,10,000 | ₹1,10,000 | 34.4% |
| Baner | ₹2,40,000 | ₹2,05,000 | ₹35,000 | 14.6% |
| **Consolidated** | **₹5,60,000** | **₹4,15,000** | **₹1,45,000** | **25.9%** |

Consolidated = sum of branches; consolidated margin is recomputed from totals, not averaged.

## 10. Report Access

| Report | Owner | Manager |
|---|---|---|
| Consolidated overview, branch comparison, consolidated PDF | ✅ | ❌ |
| Single-branch reports/PDF | ✅ any | ✅ own branch only (server forces `branchId`) |

Trainer salaries recorded as expenses reduce profit; shared owner-level costs not tied to a branch (e.g. head-office) are [Q: not supported in v1 — expenses are branch-specific].

## 11. Rounding & Currency

Integer paise; percentages rounded to 1 decimal for display only; no tax modelling (Q13).

## 12. Open Accounting Questions

| ID | Question |
|---|---|
| Q-Acc1 | Confirm cash-basis revenue (vs recognizing membership revenue evenly over the membership period). Default: cash-basis; optionally a "deferred revenue" view later [F]. |
| Q-Acc2 | GST/tax display on receipts (Q13). |
| Q-Acc3 | Treatment of partially-used membership refunds (policy-driven; manual amount in v1). |
