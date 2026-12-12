---
title: Dashboard Pages
description: Detailed guide to each dashboard page
---

# Dashboard Pages

Complete reference for each page in the merchant dashboard.

## Dashboard Overview (`/dashboard`)

**Purpose:** High-level view of recovery status and quick actions.

### Components

| Component | Description |
|-----------|-------------|
| **Actionable Count** | Transactions needing attention |
| **Risk Distribution** | Bar chart: Low/Medium/High risk |
| **Recent Activity** | Last 10 pipeline executions |
| **Quick Actions** | Links to Transactions, Recovery, Audit |

### Data Shown

```text
┌─────────────────────────────────────────────────────────────┐
│  Dashboard                                    Aurora Merchants │
├─────────────────────────────────────────────────────────────┤
│  📊  Actionable Transactions: 23                            │
│  ⚠️  High Risk: 5    🟡 Medium: 12    🟢 Low: 6            │
│  ✅  Recovered This Month: $12,450 (simulated)              │
├─────────────────────────────────────────────────────────────┤
│  Recent Activity                                            │
│  • txn_00042 → payment_link → completed  2h ago            │
│  • txn_00038 → manual_followup → pending    5h ago         │
│  • txn_00035 → retry → failed              1d ago          │
└─────────────────────────────────────────────────────────────┘
```

## Transactions (`/dashboard/transactions`)

**Purpose:** Filterable, paginated table of all transactions.

### Features

| Feature | Description |
|---------|-------------|
| **Pagination** | 25 rows per page |
| **Sorting** | Click column headers |
| **Filtering** | Status, risk level, date range |
| **Search** | Transaction ID, customer email |
| **Row Click** | Navigate to Diagnosis |

### Columns

| Column | Sortable | Filterable |
|--------|----------|------------|
| Transaction ID | ✅ | ✅ (search) |
| Amount | ✅ | — |
| Status | ✅ | ✅ |
| Failure Reason | ✅ | ✅ |
| Risk Score | ✅ | ✅ (Low/Med/High) |
| Recoverability | ✅ | — |
| Recommended Action | ✅ | ✅ |
| Created At | ✅ | ✅ (date range) |
| Actions | — | — |

### Filters

```typescript
// Example filter state
{
  status: 'failed',           // succeeded, failed, pending
  riskLevel: 'high',          // low, medium, high
  dateFrom: '2024-01-01',
  dateTo: '2024-01-31',
  search: 'txn_00042'
}
```

## Diagnosis (`/dashboard/dashboard/diagnosis/[transactionId]`)

**Purpose:** Six-stage pipeline walkthrough with evidence and reasoning.

### Layout

```
┌────────────────────────────────────────────────────────────┐
│  Diagnosis: txn_00042                    [Back] [Refresh]  │
├────────────────────────────────────────────────────────────┤
│  Transaction Details                                       │
│  Amount: $149.99  |  Status: failed  |  Processor: stripe │
│  Created: Jan 15, 2024 10:30 AM  |  Retry Count: 0        │
├────────────────────────────────────────────────────────────┤
│  Pipeline Progress:  ●──●──●──●──○──○  (4/6 complete)     │
│  Detection → Prioritization → Diagnosis → Strategy → ...   │
├────────────────────────────────────────────────────────────┤
│  Stage Cards (click to expand)                             │
│                                                            │
│  ┌─ Detection ─────────────────────────────────────────┐  │
│  │ Decision: actionable                                │  │
│  │ Reason: Retryable failure, 0 retries, under cap    │  │
│  │ Evidence: [processor_response_code=card_declined]  │  │
│  └────────────────────────────────────────────────────┘  │
│                                                            │
│  ┌─ Prioritization ────────────────────────────────────┐  │
│  │ Risk: 68/100    Recoverability: 75/100             │  │
│  │ Factors: Amount=20, Urgency=35, RetryPenalty=0     │  │
│  │ BaseRecoverability=70, EvidenceBonus=15            │  │
│  └────────────────────────────────────────────────────┘  │
│                                                            │
│  ┌─ Diagnosis ─────────────────────────────────────────┐  │
│  │ Failure Reason: issuer_decline                      │  │
│  │ Recoverable: true    Confidence: 88%               │  │
│  │ Evidence:                                           │  │
│  │   • processor_response_code=card_declined          │  │
│  │   • retry_count=0                                  │  │
│  │   • customer_has_alt_payment_method=true           │  │
│  │ Reasoning: Customer has paid with alternative      │  │
│  │   method before; issuer declines often resolve     │  │
│  │   with payment method switch.                      │  │
│  └────────────────────────────────────────────────────┘  │
│                                                            │
│  ┌─ Strategy ──────────────────────────────────────────┐  │
│  │ Action: switch_payment_method                       │  │
│  │ Allowed Candidates: [switch_payment_method,         │  │
│  │   payment_link, retry]                              │  │
│  │ Policy: Allowed (no retry cap, retryable)          │  │
│  │ Reasoning: High recoverability with alt method     │  │
│  └────────────────────────────────────────────────────┘  │
│                                                            │
│  ┌─ Recovery ──────────────────────────────────────────┐  │
│  │ Status: completed (simulated)                       │  │
│  │ Provider: simulator    Seed: 42                     │  │
│  │ Result: success    Provider Response: approved      │  │
│  └────────────────────────────────────────────────────┘  │
│                                                            │
│  ┌─ Verification ──────────────────────────────────────┐  │
│  │ Status: passed                                      │  │
│  │ Checks:                                             │  │
│  │   ✅ Amount matches (14999 == 14999)               │  │
│  │   ✅ Idempotent (no duplicate execution)           │  │
│  │   ✅ Policy consistent (no policy change)          │  │
│  │   ❌ Provider confirmed (simulated run)            │  │
│  └────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────┘
```

### Key Features

- **Expandable stage cards** — Click to see evidence/reasoning
- **Visual progress bar** — Shows completed stages
- **Evidence citations** — Traceable to source data
- **Policy decisions** — Shows why actions allowed/blocked
- **Simulation vs Live badges** — Clear distinction

## Recovery (`/dashboard/recovery`)

**Purpose:** Manage recovery executions, approvals, and live status.

### Tabs

| Tab | Description |
|-----|-------------|
| **Pending Approvals** | Executions awaiting human approval |
| **Executing** | Live recoveries in progress |
| **Completed** | Finished executions (simulated + live) |
| **Failed** | Failed or expired executions |

### Pending Approvals Table

| Column | Description |
|--------|-------------|
| Execution ID | Link to diagnosis |
| Transaction | Amount, customer |
| Strategy | Proposed action |
| Reason | Why approval needed |
| Created | Timestamp |
| Actions | Approve / View |

### Approve Modal

```
┌─────────────────────────────────────────────┐
│  Approve Execution: exec_live_abc123        │
├─────────────────────────────────────────────┤
│  Transaction: txn_00042 ($1,200.00)         │
│  Strategy: manual_followup                  │
│  Approval Required: Amount > $1,000         │
│                                             │
│  Approver Email: [ops@merchant.com    ]     │
│                                             │
│  [Cancel]              [Approve & Execute]  │
└─────────────────────────────────────────────┘
```

## Audit Log (`/dashboard/audit-log`)

**Purpose:** View and verify tamper-evident event log.

### Features

| Feature | Description |
|---------|-------------|
| **Event Table** | Type, transaction, timestamp, hash |
| **Filters** | Event type, transaction, date range |
| **Hash Chain View** | Visual link between events |
| **Verify Button** | Runs `audit verify` |
| **Event Detail** | Full JSON payload modal |

### Event Types

| Type | Stage | Description |
|------|-------|-------------|
| `pipeline.started` | — | Pipeline initiated |
| `detection.completed` | 1 | Detection decision |
| `prioritization.completed` | 2 | Risk/recoverability |
| `diagnosis.completed` | 3 | Failure reason, evidence |
| `strategy.completed` | 4 | Chosen action, policy |
| `recovery.executed` | 5 | Execution result |
| `verification.completed` | 6 | Verification checks |
| `execution.approved` | — | Human approval |
| `execution.checked` | — | Provider confirmation |

### Verification Result

```
┌─────────────────────────────────────────────┐
│  Audit Log Verification                     │
├─────────────────────────────────────────────┤
│  Status: ✅ VALID                           │
│  Events Verified: 1,247                     │
│  Head Hash: e4c8b2a1f3d9...                │
│  Chain Intact: true                         │
│  Gaps: 0    Mismatches: 0                  │
│                                             │
│  [Run Verification Again]                   │
└─────────────────────────────────────────────┘
```

## Demo (`/dashboard/demo`)

**Purpose:** Narrated walkthrough of the five decision cases.

### Cases Presented

| Case | Title | Outcome |
|------|-------|---------|
| 1 | Switch Payment Method | ✅ Executed → Verified |
| 2 | Already Succeeded | ⏭️ Skipped |
| 3 | Retry Cap Hit | 🛑 Blocked |
| 4 | Manual Review Required | 👀 Escalated |
| 5 | Approval Required | ⏳ Pending |

### Features

- **Interactive pipeline flow** — Visual stage progression
- **Narrated explanations** — Why each decision was made
- **Evidence display** — Source data for each stage
- **Policy rationale** — Business logic behind gates
- **Live/SIM badges** — Clear execution mode indicators

## Responsive Design

All pages work on:
- **Desktop** (1200px+) — Full layout
- **Tablet** (768-1199px) — Collapsed sidebar
- **Mobile** (<768px) — Drawer navigation, stacked cards

## Accessibility

- **Semantic HTML** — Proper heading hierarchy
- **Keyboard navigation** — All interactive elements reachable
- **ARIA labels** — Screen reader support
- **Color contrast** — WCAG AA compliant
- **Focus indicators** — Visible focus rings