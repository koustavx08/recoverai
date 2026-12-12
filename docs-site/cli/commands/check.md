---
title: recoverai check
description: Check provider payment status for a live execution
---

# recoverai check

Polls the payment provider (Razorpay) to confirm if a customer has paid. Updates execution status based on provider response.

## Usage

```bash
recoverai check <executionId> [options]
```

## Required Arguments

| Argument | Description |
|----------|-------------|
| `executionId` | ID of live execution (from `recover --live` or `approve`) |

## Options

| Option | Description |
|--------|-------------|
| `--json` | Output JSON |

## Prerequisites

- Execution must be live (not simulated)
- Razorpay credentials configured (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`)
- Execution must use `payment_link` action

## Flow

```bash
# 1. Live recovery creates payment link
recoverai recover --transaction txn_00007 --live --email customer@example.com
# → exec_live_abc123 (status: pending, providerReference: plink_xyz)

# 2. Later: check if customer paid
recoverai check exec_live_abc123
```

## Output (Paid)

```text
Checking exec_live_abc123...
  Provider: Razorpay (plink_xyz)
  Status: paid
  Paid at: 2024-01-15T14:22:00Z
  Amount: $149.99
  ✓ Execution updated: completed
  ✓ Verification passed
  ✓ Recovered revenue recorded: $149.99
```

## Output (Not Paid Yet)

```text
Checking exec_live_abc123...
  Provider: Razorpay (plink_xyz)
  Status: pending
  Expires: 2024-01-22T10:30:00Z
  → Customer has not paid yet. Check again later.
```

## Output (Expired)

```text
Checking exec_live_abc123...
  Provider: Razorpay (plink_xyz)
  Status: expired
  → Payment link expired without payment.
  ✓ Execution updated: failed
```

## JSON Output (Paid)

```json
{
  "executionId": "exec_live_abc123",
  "provider": "razorpay",
  "providerReference": "plink_xyz",
  "providerStatus": "paid",
  "paidAt": "2024-01-15T14:22:00Z",
  "amount": 14999,
  "currency": "USD",
  "executionStatus": "completed",
  "verification": {
    "passed": true,
    "checks": [
      { "name": "provider_confirmed", "passed": true },
      { "name": "amount_matches", "passed": true },
      { "name": "idempotency", "passed": true },
      { "name": "policy_consistent", "passed": true }
    ]
  },
  "recoveredRevenue": 14999
}
```

## Status Transitions

```
pending → (check) → paid → completed (revenue counted)
pending → (check) → pending (no change, check again later)
pending → (check) → expired → failed
pending → (check) → cancelled → failed
```

## Important: Revenue Recognition

**Only provider-confirmed payments count as recovered revenue.**

- Simulated executions: Never count as revenue
- Live executions: Only count after `check` confirms `paid`
- Report shows separate columns: Simulated vs Live Confirmed

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Check completed (status may be paid/pending/expired) |
| `1` | Execution not found or not live |
| `3` | Missing Razorpay credentials |
| `4` | Database error |
| `5` | Razorpay API error |

## Automation

```bash
# Check all pending executions (cron job)
for exec in $(recoverai audit log --type recovery.executed --status pending --json | jq -r '.[].id'); do
  recoverai check "$exec"
done
```

## Notes

- **Idempotent** — Multiple checks safe, won't double-count
- **Updates execution** — Status changes persisted to database
- **Verification runs** — Full verification after status update
- **Audit logged** — Each check recorded in audit trail