---
title: recoverai approve
description: Approve and execute a pending recovery action
---

# recoverai approve

Approves a pending execution and triggers the live recovery. Re-runs the pipeline to verify the strategy hasn't changed.

## Usage

```bash
recoverai approve <executionId> [options]
```

## Required Arguments

| Argument | Description |
|----------|-------------|
| `executionId` | ID of pending execution (from `recover --live`) |

## Required Options

| Option | Description |
|--------|-------------|
| `--approver <email>` | Email of person approving (logged in audit) |

## Options

| Option | Description |
|--------|-------------|
| `--json` | Output JSON |

## Flow

```bash
# 1. Create pending execution
recoverai recover --transaction txn_00002 --live --email customer@example.com
# → exec_live_xyz789 (status: pending_approval)

# 2. Approve
recoverai approve exec_live_xyz789 --approver ops@merchant.com

# Pipeline re-runs, strategy verified, then executes live
# → exec_live_xyz789 (status: executing → completed/failed)
```

## What Happens

1. **Loads execution** — Finds pending execution by ID
2. **Re-runs pipeline** — Runs Detection → Strategy on same transaction
3. **Verifies strategy** — Compares new strategy with original
4. **If changed** — Refuses approval, shows diff
5. **If same** — Executes live recovery
6. **Logs approval** — Records approver, timestamp in audit log

## Output

```text
Approving exec_live_xyz789...
  Re-running pipeline for txn_00002...
  Strategy verified: manual_followup (unchanged)
  Executing live via SMTP...
  ✓ Email sent to customer@example.com
  Status: executing → check with 'recoverai check exec_live_xyz789'
```

```json
{
  "executionId": "exec_live_xyz789",
  "status": "executing",
  "approvedBy": "ops@merchant.com",
  "approvedAt": "2024-01-15T11:00:00Z",
  "strategyVerified": true,
  "nextStep": "Check provider confirmation with 'recoverai check exec_live_xyz789'"
}
```

## Strategy Change Detection

If pipeline re-run produces different strategy:

```text
Approving exec_live_xyz789...
  Re-running pipeline for txn_00002...
  ❌ Strategy changed!
  Original: manual_followup
  Current:  payment_link
  Reason: Customer payment history updated since original run
  Approval refused. Run 'recoverai recover' again for new strategy.
```

## Audit Log

Approval recorded as:

```json
{
  "type": "execution.approved",
  "executionId": "exec_live_xyz789",
  "approver": "ops@merchant.com",
  "timestamp": "2024-01-15T11:00:00Z",
  "strategyVerified": true
}
```

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Approved and executed |
| `1` | Execution not found or not pending |
| `2` | Missing `--approver` |
| `3` | Strategy changed — approval refused |
| `4` | Database error |
| `5` | Provider error during execution |

## Notes

- **Idempotent** — Approving twice returns error (already approved)
- **Strategy lock** — Prevents executing stale decisions
- **Accountability** — Approver email permanently in audit log
- **Re-runs full pipeline** — Not just recovery stage