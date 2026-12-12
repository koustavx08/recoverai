---
title: recoverai recover
description: Execute recovery for a single transaction (simulated or live)
---

# recoverai recover

Executes a recovery action for a single transaction. Simulation is default; live execution requires `--live` flag and credentials.

## Usage

```bash
recoverai recover --transaction <id> [options]
```

## Required Options

| Option | Description |
|--------|-------------|
| `--transaction <id>` | Transaction ID to recover |

## Options

| Option | Description |
|--------|-------------|
| `--live` | Execute live (requires credentials) |
| `--email <address>` | Customer email (required for live payment_link, manual_followup) |
| `--action <name>` | Force specific action (bypasses strategy) |
| `--json` | Output JSON |

## Simulation (Default)

```bash
recoverai recover --transaction txn_00002

# Output:
# Execution created: exec_sim_abc123
# Action: switch_payment_method
# Result: success (simulated)
# Verification: passed
```

## Live Execution

### Prerequisites

```bash
# Razorpay for payment_link
export RAZORPAY_KEY_ID=rzp_live_...
export RAZORPAY_KEY_SECRET=...

# SMTP for manual_followup (email)
export SMTP_HOST=smtp.sendgrid.net
export SMTP_PORT=587
export SMTP_USER=apikey
export SMTP_PASSWORD=SG...
export SMTP_FROM=recovery@merchant.com
```

### Execute Live

```bash
# Payment link (requires --email)
recoverai recover --transaction txn_00007 --live --email customer@example.com

# Email follow-up (requires --email)
recoverai recover --transaction txn_00008 --live --email customer@example.com
```

### Approval Gate

If strategy requires approval (high-value manual_followup, payment_link, or manual_review):

```bash
recoverai recover --transaction txn_00002 --live --email customer@example.com
# Output:
# Execution created: exec_live_xyz789
# Status: pending_approval
# Reason: manual_followup on amount > $1000 requires approval
```

Then approve:

```bash
recoverai approve exec_live_xyz789 --approver ops@merchant.com
```

## Actions

| Action | Live Provider | Simulation | Live Requirements |
|--------|---------------|------------|-------------------|
| `retry` | ❌ Blocked | ✅ | Never allowed live (needs saved token) |
| `switch_payment_method` | ❌ N/A | ✅ | N/A (simulation only) |
| `payment_link` | Razorpay | ✅ | `RAZORPAY_*`, `--email` |
| `manual_followup` | SMTP | ✅ | `SMTP_*`, `--email` |
| `manual_review` | ❌ Blocked | ✅ | Never executes (human required) |

## Output (Simulation)

```json
{
  "executionId": "exec_sim_abc123",
  "transactionId": "txn_00002",
  "action": "switch_payment_method",
  "status": "completed",
  "provider": "simulator",
  "simulated": true,
  "seed": 42,
  "success": true,
  "providerResponse": "approved",
  "verification": { "passed": true }
}
```

## Output (Live - Payment Link)

```json
{
  "executionId": "exec_live_xyz789",
  "transactionId": "txn_00007",
  "action": "payment_link",
  "status": "pending",
  "provider": "razorpay",
  "simulated": false,
  "providerReference": "plink_abc123",
  "customerEmail": "customer@example.com",
  "createdAt": "2024-01-15T10:30:00Z"
}
```

## Output (Live - Pending Approval)

```json
{
  "executionId": "exec_live_xyz789",
  "transactionId": "txn_00002",
  "action": "manual_followup",
  "status": "pending_approval",
  "provider": "smtp",
  "simulated": false,
  "requiresApproval": true,
  "approvalThreshold": 100000,
  "createdAt": "2024-01-15T10:30:00Z"
}
```

## Forcing an Action

```bash
# Bypass strategy selection (testing only)
recoverai recover --transaction txn_00002 --action payment_link --live --email customer@example.com
```

**Warning:** Bypasses policy checks. Use only for testing.

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Success |
| `1` | Transaction not found |
| `2` | Missing `--transaction` or `--email` |
| `3` | Missing live credentials |
| `4` | Database error |
| `5` | Provider error (Razorpay/SMTP) |

## Safety

- **No fallback** — `--live` fails if credentials missing, never simulates
- **Retry blocked live** — Requires saved payment token (never stored)
- **Approval logged** — All approvals in audit trail
- **Email not stored** — Passed to provider for single call only