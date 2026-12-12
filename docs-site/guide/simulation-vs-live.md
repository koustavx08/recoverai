---
title: Simulation vs Live Recovery
description: Understanding RecoverAI's simulation-first approach and live execution
---

# Simulation vs Live Recovery

RecoverAI uses a **simulation-first** architecture. Live execution is explicit, opt-in, and per-transaction.

## Why Simulation First?

| Benefit | Description |
|---------|-------------|
| **Safe by default** | No real money moves, no customer emails sent, no gateway calls |
| **Reproducible** | Same transaction + strategy + seed = identical result |
| **Fast iteration** | Test strategies on 10k transactions in ~7 seconds |
| **No credentials needed** | Works out of the box for evaluation and development |
| **Audit trail** | Simulated executions are fully logged for analysis |

## Simulation Details

### Deterministic Seeding

```bash
# Default seed: 42
npx recoverai pipeline run --transaction txn_00002

# Custom seed for reproducible testing
npx recoverai pipeline run --transaction txn_00002 --seed 12345
```

The seed controls:
- Random number generation for success/failure
- Simulated provider response timing
- Simulated network conditions

### Simulation Probabilities

Based on historical recovery data (configurable in `packages/integrations/src/simulator.ts`):

| Action \ Failure | insufficient_funds | card_expired | issuer_decline | timeout | processing_error |
|------------------|-------------------|--------------|----------------|---------|------------------|
| `retry` | 35% | 10% | 25% | 70% | 40% |
| `switch_payment_method` | 15% | 85% | 40% | 10% | 20% |
| `payment_link` | 60% | 75% | 50% | 20% | 55% |
| `manual_followup` | 45% | 30% | 35% | 15% | 25% |

### Simulation Output

```json
{
  "executionId": "exec_sim_abc123",
  "action": "payment_link",
  "status": "completed",
  "provider": "simulator",
  "simulated": true,
  "seed": 42,
  "success": true,
  "providerResponse": "approved",
  "simulatedAt": "2024-01-15T10:30:00.123Z",
  "verification": { "passed": true }
}
```

## Live Recovery

### When to Use Live

- Production recovery campaigns
- Real customer outreach
- Measuring actual recovery rates
- Integration testing with providers

### Prerequisites

| Provider | Required Environment Variables |
|----------|-------------------------------|
| **Razorpay** (payment links) | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` |
| **SMTP** (email follow-up) | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` |

### Live Execution Flow

```bash
# 1. Request live recovery (creates pending execution)
recoverai recover --transaction txn_00007 --live --email customer@example.com

# Output:
# Execution created: exec_live_xyz789
# Status: pending_approval (if strategy requires approval)
# OR
# Status: executing (if no approval needed)
```

### Approval Gate

Strategies requiring approval (configured in policy):
- `manual_followup` on transactions > $1000
- `payment_link` on transactions > $5000
- Any `manual_review` strategy

```bash
# 2. Approve and execute
recoverai approve exec_live_xyz789 --approver ops@merchant.com

# Re-runs pipeline, verifies strategy unchanged, then executes live
```

### Provider Confirmation

**Critical:** Nothing counts as "recovered revenue" until the provider confirms payment.

```bash
# 3. Check payment status
recoverai check exec_live_xyz789

# Polls Razorpay for payment link status
# Updates execution to: completed (paid) / failed (expired/declined)
```

### Live Output

```json
{
  "executionId": "exec_live_xyz789",
  "action": "payment_link",
  "status": "completed",
  "provider": "razorpay",
  "simulated": false,
  "providerReference": "plink_abc123",
  "providerConfirmed": true,
  "confirmedAt": "2024-01-15T14:22:00Z",
  "customerEmail": "customer@example.com",
  "verification": { "passed": true }
}
```

## Comparison

| Aspect | Simulation | Live |
|--------|------------|------|
| **Default** | ✅ Yes | ❌ Opt-in (`--live`) |
| **Credentials** | None required | Razorpay/SMTP required |
| **Speed** | ~1ms per transaction | ~500-2000ms per transaction |
| **Customer Impact** | None | Real emails/links sent |
| **Revenue Counted** | No (simulated only) | Yes (after provider confirmation) |
| **Reproducible** | Yes (with `--seed`) | No (real-world variance) |
| **Approval Gate** | Simulated | Real (audit logged) |
| **Audit Log** | Full trail | Full trail + provider refs |

## Safety Guarantees

### Policy Applies to Both

The same execution policy gates both simulation and live:
- `manual_review` never executes
- Non-retryable failures block `retry`
- Retry cap blocks `retry`
- Approval requirements enforced

### No Fallback

```bash
# This FAILS if credentials missing — never falls back to simulation
recoverai recover --transaction txn_00007 --live
# Error: RAZORPAY_KEY_ID not configured. Live execution requires credentials.
```

### Approval Accountability

```bash
recoverai approve exec_xyz --approver ops@merchant.com
# Records in audit log:
# { event: "execution.approved", approver: "ops@merchant.com", executionId: "exec_xyz" }
```

### No Stored Customer Data

Customer email passed to provider for **that one call only**:
- Not stored in database
- Not logged in audit trail
- Not retained in memory beyond the call

### Automatic Retry Blocked Live

```bash
recoverai recover --transaction txn_00007 --live --action retry
# Error: Live automatic retry is blocked. Requires saved payment token which RecoverAI never stores.
```

## Batch vs Single

| Mode | Simulation | Live |
|------|------------|------|
| **Pipeline run** | ✅ All transactions | ❌ Single only (`--transaction`) |
| **CLI `recover`** | ✅ Single | ✅ Single only |
| **Dashboard** | ✅ All views simulated | ❌ Dashboard is simulation-only |

## Reporting Difference

```bash
npx recoverai report
```

```text
📊 Portfolio Report
┌─────────────────────────────┬──────────┬──────────┐
│ Metric                      │ Simulated │ Live     │
├─────────────────────────────┼──────────┼──────────┤
│ Total Executions            │ 142      │ 12       │
│ Successful                  │ 89       │ 7        │
│ Failed                      │ 53       │ 3        │
│ Pending                     │ 0        │ 2        │
├─────────────────────────────┼──────────┼──────────┤
│ Simulated Recovered Revenue │ $18,450  │ —        │
│ Live Confirmed Revenue      │ —        │ $3,200   │
│ Pending Live Revenue        │ —        │ $1,200   │
└─────────────────────────────┴──────────┴──────────┘
```

**Only provider-confirmed live payments count as recovered revenue.**

## Best Practices

1. **Always simulate first** — Run full pipeline on your dataset before any live attempts
2. **Start small** — Test with 1-2 live transactions, monitor results
3. **Use approval gates** — Enable for high-value or sensitive strategies
4. **Monitor provider confirmations** — Run `recoverai check` regularly on pending executions
5. **Keep audit logs** — Export audit log periodically for compliance
6. **Separate environments** — Use different Razorpay/SMTP accounts for staging vs production

## Configuration

```bash
# .env for live recovery
RAZORPAY_KEY_ID=rzp_live_...
RAZORPAY_KEY_SECRET=...
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASSWORD=SG....
SMTP_FROM=recovery@merchant.com
```

Never commit credentials. Use environment variable management (Vercel, Docker secrets, etc.).