# 13 — WhatsApp Automation

Uses the **official WhatsApp Business Cloud API** (Meta). Members never use the GymPilot app; WhatsApp is their only channel.

## 1. Setup Requirements

| Item | Notes |
|---|---|
| Meta Business account + WhatsApp Business Account (WABA) | Business verification recommended for higher limits |
| Phone number | Dedicated number registered to the Cloud API [Q: one number per gym business vs shared GymPilot number — decide; per-gym recommended for brand trust, requires per-tenant credentials] |
| Access token | System-user permanent token (server-side only) |
| Message templates | Created and approved in Meta Business Manager |
| Webhook | Public HTTPS URL for status updates |

## 2. Message Types and Templates

Business-initiated messages outside the 24-hour customer-service window **must** use pre-approved templates (category *Utility*; announcements may be classed *Marketing* by Meta and cost differently — check current pricing [R]).

| `type` | Template name (proposed) | Variables | Trigger |
|---|---|---|---|
| expiry_reminder | `membership_expiry_reminder` | {{1}} name, {{2}} plan, {{3}} expiry date, {{4}} gym/branch | Job: D-7, D-3, D-1 (configurable) |
| expiry_notice | `membership_expired` | name, plan, date | Job: day after expiry |
| payment_due | `payment_due_reminder` | name, due amount, plan, branch | Job: dues older than N days; manual |
| payment_confirmation | `payment_received` | name, amount, receipt no., balance | Event: payment recorded |
| renewal_confirmation | `membership_renewed` | name, plan, new end date | Event: renewal |
| closure | `gym_closure_notice` | name, date/range, reason, branch | Manual announcement |
| maintenance | `gym_maintenance_notice` | name, date/time, impact, branch | Manual |
| announcement | `gym_announcement` | name, message (short), branch | Manual |

Example (expiry reminder, English):
> Hi {{1}}, your {{2}} membership at {{4}} expires on {{3}}. Please renew to continue without interruption. Reply STOP to opt out.

Template rules: submit each language separately; avoid promotional wording in Utility templates; keep variables short; store `templateName` + `language` on each notification. English first [Q12].

## 3. Consent & Opt-In

- Members must **opt in** before any message. Capture at registration (checkbox/verbal consent recorded by staff with `source`) → `members.whatsappOptIn {status, at, source, recordedBy}`.
- Default status `unknown` → **no messages sent** (notification logged as `skipped`, `skipReason: no_opt_in`).
- Opt-out: member replies "STOP" (inbound webhook) or staff records opt-out → `status: opted_out`; never message again until opt-in.
- Transactional payment confirmations also require opt-in in v1 [R] for simplicity and compliance.
- Keep a consent audit trail (who/when/how).

## 4. Background Jobs: Detecting Expiry and Sending

```mermaid
flowchart TD
  A[expiryReminderJob runs daily 09:00 per branch timezone] --> B[Lock acquired?]
  B -- No --> Z[Exit]
  B -- Yes --> C[For each active branch & each reminder offset d in gym.settings.reminderDaysBeforeExpiry]
  C --> D[Query memberships status=active AND endDate = today + d]
  D --> E[Skip if member archived or no opt-in]
  E --> F[Build dedupeKey = expiry_reminder:membershipId:D-d]
  F --> G{Notification with dedupeKey exists?}
  G -- Yes --> H[Skip]
  G -- No --> I[Insert notification status=queued]
  I --> J[Send worker → WhatsApp Cloud API]
```

Key properties:

1. **Idempotent:** unique `{branchId, dedupeKey}` prevents duplicate reminders if the job re-runs.
2. **Time-zone aware:** run at a local hour per branch (job fires hourly and processes branches whose local time is 09:00).
3. **Rate-aware:** send queue throttled (e.g. ≤ 20 msg/s, lower initially) to respect API limits and tiered daily messaging limits.
4. **Renewed members skipped:** if a newer membership already covers the date, no reminder.
5. **Decoupled:** the scan only *creates* queued notifications; a separate sender processes the queue so failures don't block scanning.

`paymentDueJob`: memberships with `amountDue > 0`, not cancelled, due-reminder cadence (e.g. 3, 10, 20 days after start) with dedupe keys `payment_due:membershipId:N`.

Event-driven: payment/renewal creation inserts a queued notification in the same request flow (after transaction commit).

## 5. Sending (Cloud API)

`POST https://graph.facebook.com/{version}/{WA_PHONE_NUMBER_ID}/messages` with `type: "template"`, `to` = E.164 without `+`, template `name`, `language.code`, and `components[body].parameters`. Store the returned `messages[0].id` as `waMessageId`, set `status: sent`.

## 6. Delivery Status & Webhooks

```mermaid
sequenceDiagram
  participant S as Sender worker
  participant W as WhatsApp Cloud API
  participant H as Webhook endpoint
  participant DB as notifications
  S->>W: send template
  W-->>S: 200 + waMessageId
  S->>DB: status=sent
  W->>H: POST status delivered/read/failed (signed)
  H->>H: verify signature
  H->>DB: match waMessageId → update status/timestamps
  W->>H: inbound message "STOP"
  H->>DB: members.whatsappOptIn=opted_out
```

Status progression: `queued → sent → delivered → read`, or `failed`. Webhook events may arrive out of order — only move forward (never downgrade `read` to `delivered`).

## 7. Failure Handling

| Failure | Handling |
|---|---|
| Network/5xx/rate limit (429, throughput) | Retry with exponential backoff (e.g. 1m, 5m, 30m, 2h), max 4 attempts, then `failed` |
| Invalid number / not on WhatsApp / user blocked | Permanent `failed` with Meta error code; flag member "WhatsApp unreachable" in UI [R] |
| Template not approved/paused | Fail fast, alert owner/admin; stop job for that template |
| Re-engagement/24h window errors | Use templates only |
| Token expired/invalid | Critical alert; pause sending |
| Webhook missed | Reconciliation job (optional) marks long-`sent` messages as `unknown` after 24h |

Users can retry failed messages manually (`POST /notifications/:id/retry`) when error is retryable.

## 8. Message History

`notifications` is the history: filterable by member, type, status, date. Member profile "Messages" tab shows their thread. Retain ≥ 12 months [R].

## 9. Manual Announcements

Manager/owner selects template + variables + audience (all opted-in / active only / selected). The API returns counts (`queued`, `skipped` with reasons) **before** sending via a preview step [R]. Rate caps (e.g. max N announcements/day/branch) discourage spam.

## 10. Compliance & Quality

- Only message opted-in members; honour STOP immediately.
- Keep content relevant to the gym relationship.
- Monitor Meta's quality rating; high block/report rates reduce limits.
- Respect Meta policies and pricing (conversation/message pricing changes — verify current rules before launch).

## 11. Testing

Use Meta's test number and sandbox recipients; mock `whatsappService` in unit tests; simulate webhooks with signed payload fixtures. See doc 14.
