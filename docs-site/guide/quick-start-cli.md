---
title: Quick Start (CLI)
description: Run your first payment recovery analysis with the CLI
---

# Quick Start: CLI

Run a complete payment recovery analysis in under 30 seconds.

## 1. Initialize

```bash
npx recoverai init
```

Creates `~/.recoverai/recoverai.db` (SQLite) and prints the path.

```text
✓ Database created at /home/user/.recoverai/recoverai.db
```

## 2. Analyze the Sample Data

```bash
npx recoverai analyze
```

Runs deterministic risk analysis on the bundled sample dataset (`data/demo/scenarios.json`).

### Sample Output

```text
┌──────────────┬──────────────────────┬───────┬───────────────┬────────────────────────┐
│ Transaction  │ Failure Reason       │ Risk  │ Recoverability│ Recommended Action     │
├──────────────┼──────────────────────┼───────┼───────────────┼────────────────────────┤
│ txn_00001    │ insufficient_funds   │  87   │      72       │ manual_followup        │
│ txn_00002    │ card_expired         │  45   │      85       │ switch_payment_method  │
│ txn_00003    │ issuer_decline       │  92   │      68       │ manual_review          │
│ txn_00004    │ timeout              │  61   │      79       │ retry                  │
│ txn_00005    │ already_succeeded    │   0   │       0       │ (detection: skipped)   │
└──────────────┴──────────────────────┴───────┴───────────────┴────────────────────────┘
```

**Key columns:**
- **Risk** (0-100): How much revenue is at stake × urgency
- **Recoverability** (0-100): Likelihood the failure can be resolved
- **Recommended Action**: The strategy the pipeline would choose

## 3. Run the Full Pipeline

```bash
# Single transaction (always simulated)
npx recoverai pipeline run --transaction txn_00002

# All transactions in the dataset
npx recoverai pipeline run
```

### Pipeline Output

```text
🔄 Pipeline: txn_00002
  Detection        → actionable (retryable, under cap)
  Prioritization   → risk=45, recoverability=85
  Diagnosis        → card_expired, recoverable=true, evidence=[...]
  Strategy         → switch_payment_method (policy-allowed)
  Recovery         → simulated: success (seed=42)
  Verification     → passed (provider_confirmed=false, simulated=true)
✓ Completed: switch_payment_method → verified
```

Each stage shows its decision and reasoning.

## 4. View the Portfolio Report

```bash
npx recoverai report
```

```text
📊 Portfolio Report
┌─────────────────────────────┬──────────┐
│ Total Transactions          │ 5        │
│ Actionable                  │ 4        │
│ Skipped (already succeeded) │ 1        │
│ Blocked (retry cap)         │ 0        │
├─────────────────────────────┼──────────┤
│ Simulated Recovered         │ $2,847.50│
│ Live Confirmed              │ $0.00    │
│ Pending Approval            │ $1,200.00│
└─────────────────────────────┴──────────┘
```

## 5. Try Your Own Data

### Ingest a CSV File

```bash
npx recoverai ingest --file ./my-payments.csv
```

**Required CSV columns:**
```csv
id,merchant_id,amount,currency,status,processor,processor_response_code,created_at,retry_count
txn_123,merchant_001,149.99,USD,failed,stripe,card_declined,2024-01-15T10:30:00Z,0
```

### Analyze Your Data

```bash
npx recoverai analyze --file ./my-payments.csv --json
```

The `--json` flag outputs machine-readable results for integration.

## 6. Key Flags

| Flag | Description |
|------|-------------|
| `--file <path>` | Use a specific JSON/CSV file instead of bundled data |
| `--json` | Output JSON instead of table |
| `--seed <number>` | Make simulation reproducible (default: 42) |
| `--help` | Show command-specific help |

```bash
# Reproducible simulation
npx recoverai pipeline run --transaction txn_00002 --seed 12345

# JSON output for scripting
npx recoverai analyze --json | jq '.transactions[] | select(.risk > 80)'
```

## The Five Demo Cases

The bundled `data/demo/scenarios.json` demonstrates the decision framework:

| Case | Scenario | Outcome |
|------|----------|---------|
| 1 | Issuer decline, customer has paid by another method before | `switch_payment_method` → executed → verified |
| 2 | Transaction already succeeded | Detection stops it; nothing else runs |
| 3 | Three failed attempts already | Blocked before diagnosis — retrying again would hurt |
| 4 | Ambiguous processor error | Escalated to `manual_review`; a person has to look |
| 5 | Insufficient funds on high-value order | `manual_followup` chosen but needs approval → `pending` |

Run them all:
```bash
npx recoverai pipeline run --file data/demo/scenarios.json
```

## What's Next?

- [Live Recovery Setup](/guides/live-recovery-setup) — Enable real Razorpay/SMTP execution
- [Configuration](/cli/configuration) — Environment variables and settings
- [Commands Reference](/cli/commands) — All CLI commands with examples
- [JSON Output](/cli/json-output) — Integrate with your own tools