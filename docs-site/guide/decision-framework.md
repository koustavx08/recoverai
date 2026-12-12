---
title: Decision Framework
description: The five decision cases that drive RecoverAI's recovery logic
---

# Decision Framework

RecoverAI's pipeline produces five distinct outcomes. These cases cover the scenarios that matter for revenue recovery.

## The Five Cases

### Case 1: Switch Payment Method ✅

**Scenario:** Issuer decline, customer has paid by another method before

```text
Transaction: txn_00001
Amount: $149.99
Processor: stripe
Response: card_declined (issuer_decline)
Customer History: Previous successful payment with different card
```

**Pipeline Walkthrough:**

| Stage | Decision | Reasoning |
|-------|----------|-----------|
| Detection | `actionable` | Retryable failure, 0 retries, under cap |
| Prioritization | risk=68, recoverability=75 | High-value, recent, customer has alt method |
| Diagnosis | `issuer_decline`, recoverable=true | Evidence: processor code + payment history |
| Strategy | `switch_payment_method` | Allowed for issuer_decline; history supports it |
| Recovery | Simulated: success | Probability 0.85 for this failure/action combo |
| Verification | `passed` | All checks consistent |

**Outcome:** `executed → verified`

**Why this works:** The customer has demonstrated ability to pay with an alternative method. A payment link sent to them has high conversion probability.

---

### Case 2: Already Succeeded ⏭️

**Scenario:** Transaction already succeeded

```text
Transaction: txn_00005
Amount: $89.00
Status: succeeded
```

**Pipeline Walkthrough:**

| Stage | Decision | Reasoning |
|-------|----------|-----------|
| Detection | `skipped` | Status is `succeeded` — not at risk |
| Prioritization | — | Never runs |
| Diagnosis | — | Never runs |
| Strategy | — | Never runs |
| Recovery | — | Never runs |
| Verification | — | Never runs |

**Outcome:** `skipped` — No pipeline execution, no audit events beyond detection

**Why this matters:** Prevents wasted gateway calls, duplicate customer outreach, and audit log noise. Detection is the gatekeeper.

---

### Case 3: Retry Cap Hit 🛑

**Scenario:** Three failed attempts already

```text
Transaction: txn_00003
Amount: $299.00
Processor: stripe
Response: card_declined
Retry Count: 3 (MAX_RETRIES = 3)
```

**Pipeline Walkthrough:**

| Stage | Decision | Reasoning |
|-------|----------|-----------|
| Detection | `blocked` | `retry_count >= MAX_RETRIES` |
| Prioritization | — | Never runs |
| Diagnosis | — | Never runs |
| Strategy | — | Never runs |
| Recovery | — | Never runs |
| Verification | — | Never runs |

**Outcome:** `blocked` — Stopped before diagnosis

**Why this matters:** Retrying beyond the cap:
- Burns gateway calls on unlikely recoveries
- Trips issuer velocity/fraud controls
- Damages merchant reputation with processors
- Annoys customers who've already failed multiple times

---

### Case 4: Manual Review Required 👀

**Scenario:** Ambiguous processor error

```text
Transaction: txn_00004
Amount: $599.00
Processor: adyen
Response: "100 - Unknown error"
Retry Count: 1
```

**Pipeline Walkthrough:**

| Stage | Decision | Reasoning |
|-------|-----------|-----------|
| Detection | `actionable` | Retryable (processing_error), under cap |
| Prioritization | risk=82, recoverability=45 | High value, but ambiguous failure |
| Diagnosis | `processing_error`, recoverable=false | Low confidence (35%), ambiguous evidence |
| Strategy | `manual_review` | Policy: ambiguous + high value → human review |
| Recovery | `blocked` | Policy gate: `manual_review` never auto-executes |
| Verification | — | Never runs (blocked at policy) |

**Outcome:** `manual_review` → `blocked` (awaiting human)

**Why this matters:** Some failures are genuinely ambiguous. Automated decisions here would be guessing. Human review prevents:
- Wrong strategy selection
- Customer frustration from inappropriate actions
- Compliance issues with certain error codes

---

### Case 5: Approval Required ⏳

**Scenario:** Insufficient funds on a high-value order

```text
Transaction: txn_00002
Amount: $1,200.00
Processor: stripe
Response: insufficient_funds
Retry Count: 0
Customer: VIP tier, long history
```

**Pipeline Walkthrough:**

| Stage | Decision | Reasoning |
|-------|-----------|-----------|
| Detection | `actionable` | Retryable, 0 retries |
| Prioritization | risk=95, recoverability=70 | Very high value, recent |
| Diagnosis | `insufficient_funds`, recoverable=true | Strong evidence, customer history |
| Strategy | `manual_followup` | Allowed for insufficient_funds; high value |
| Recovery | `pending` | Policy: `manual_followup` on >$1000 requires approval |
| Verification | — | Awaiting approval |

**Outcome:** `pending` — Awaiting `recoverai approve`

**Approval Flow:**

```bash
# 1. Pipeline creates pending execution
recoverai pipeline run --transaction txn_00002
# → Creates exec_abc123 with status: pending

# 2. Human approves
recoverai approve exec_abc123 --approver ops@merchant.com
# → Re-runs pipeline, verifies strategy unchanged, executes

# 3. Later: check if customer paid
recoverai check exec_abc123
# → Polls provider, updates to completed/failed
```

**Why this matters:** High-value manual follow-ups (phone calls, personalized emails) should have human oversight. The approval gate ensures:
- Strategy hasn't changed since pipeline ran
- Accountability trail in audit log
- No automated high-touch actions

---

## Decision Matrix Summary

| Scenario | Detection | Strategy | Execution | Final State |
|----------|-----------|----------|-----------|-------------|
| Alt payment history | actionable | switch_payment_method | simulated/live | completed |
| Already succeeded | skipped | — | — | skipped |
| Retry cap (3+) | blocked | — | — | blocked |
| Ambiguous error | actionable | manual_review | blocked (policy) | manual_review |
| High-value insufficient funds | actionable | manual_followup | pending approval | pending → completed |

---

## Policy Configuration

The decision framework is driven by configurable policy:

```typescript
// packages/config/src/policy.ts
export const RECOVERY_POLICY = {
  maxRetries: 3,
  approvalThresholds: {
    manual_followup: 1000,  // Amount in USD cents
    payment_link: 5000,
  },
  manualReviewTriggers: [
    'ambiguous_failure',
    'high_value_first_failure',
    'fraud_suspected',
  ],
  blockedStrategies: {
    retry: ['fraud_suspected', 'stolen_card', 'invalid_cvc'],
  },
}
```

Modify in `packages/config/src/policy.ts` or override via environment variables.

---

## Running the Cases

```bash
# All five cases
npx recoverai pipeline run --file data/demo/scenarios.json

# Individual cases
npx recoverai pipeline run --transaction txn_00001  # Case 1
npx recoverai pipeline run --transaction txn_00005  # Case 2
npx recoverai pipeline run --transaction txn_00003  # Case 3
npx recoverai pipeline run --transaction txn_00004  # Case 4
npx recoverai pipeline run --transaction txn_00002  # Case 5
```

Each run produces a complete audit trail in the database and logs.