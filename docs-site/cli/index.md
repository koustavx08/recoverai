---
title: CLI Reference
description: Complete command reference for the RecoverAI CLI
---

# CLI Reference

The `recoverai` CLI is the primary interface for payment recovery operations. All commands work with the bundled sample data by default, or your own data via `--file`.

## Installation

```bash
# Run directly (no install)
npx recoverai <command>

# Install globally
npm install -g recoverai
# or
pnpm add -g recoverai
```

## Global Options

| Option | Description |
|--------|-------------|
| `--file <path>` | Input JSON/CSV file (default: bundled sample data) |
| `--json` | Output JSON instead of human-readable table |
| `--seed <number>` | Simulation seed for reproducibility (default: 42) |
| `--help` | Show help for command |
| `--version` | Show version |

## Commands Overview

| Command | Description |
|---------|-------------|
| [`init`](/cli/commands/init) | Create database and config |
| [`ingest`](/cli/commands/ingest) | Load transactions from file |
| [`analyze`](/cli/commands/analyze) | Deterministic risk analysis |
| [`agent`](/cli/commands/agent) | Run single pipeline stage |
| [`pipeline run`](/cli/commands/pipeline-run) | Full six-stage pipeline |
| [`recover`](/cli/commands/recover) | Execute recovery for one transaction |
| [`approve`](/cli/commands/approve) | Approve pending execution |
| [`check`](/cli/commands/check) | Check provider payment status |
| [`report`](/cli/commands/report) | Portfolio recovery report |
| [`simulate`](/cli/commands/simulate) | Exercise payment simulator |
| [`user`](/cli/commands/user) | Manage dashboard users |
| [`audit verify`](/cli/commands/audit-verify) | Verify audit log integrity |

## Quick Examples

```bash
# Initialize and analyze sample data
npx recoverai init && npx recoverai analyze

# Full pipeline on one transaction
npx recoverai pipeline run --transaction txn_00002

# Pipeline on all sample transactions
npx recoverai pipeline run

# Portfolio report
npx recoverai report

# Live recovery (requires credentials)
export RAZORPAY_KEY_ID=... RAZORPAY_KEY_SECRET=...
npx recoverai recover --transaction txn_00007 --live --email customer@example.com

# Approve and check
npx recoverai approve exec_abc123 --approver ops@merchant.com
npx recoverai check exec_abc123

# Your own data
npx recoverai ingest --file payments.csv
npx recoverai analyze --file payments.csv --json
```

## Configuration

Environment variables (`.env` or shell):

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | SQLite file path (default: `~/.recoverai/recoverai.db`) |
| `AI_API_KEY` | Anthropic API key for LLM stages |
| `AI_MODEL` | Model name (e.g., `claude-3-5-sonnet-20241022`) |
| `RAZORPAY_KEY_ID` | Live payment links |
| `RAZORPAY_KEY_SECRET` | Live payment links |
| `SMTP_HOST` | Live email follow-up |
| `SMTP_PORT` | Live email follow-up |
| `SMTP_USER` | Live email follow-up |
| `SMTP_PASSWORD` | Live email follow-up |
| `SMTP_FROM` | Live email follow-up |
| `DEBUG=1` | Full stack traces and pipeline logs |

## Data Formats

### Input JSON

```json
[
  {
    "id": "txn_123",
    "merchant_id": "merchant_001",
    "amount": 14999,
    "currency": "USD",
    "status": "failed",
    "processor": "stripe",
    "processor_response_code": "card_declined",
    "created_at": "2024-01-15T10:30:00Z",
    "retry_count": 0
  }
]
```

### Input CSV

```csv
id,merchant_id,amount,currency,status,processor,processor_response_code,created_at,retry_count
txn_123,merchant_001,14999,USD,failed,stripe,card_declined,2024-01-15T10:30:00Z,0
```

**Required fields:** `id`, `merchant_id`, `amount`, `currency`, `status`, `processor`, `processor_response_code`, `created_at`, `retry_count`

## Output Formats

### Table (Default)

Human-readable aligned tables with colors.

### JSON (`--json`)

Machine-readable for scripting and integration:

```json
{
  "transactions": [
    {
      "id": "txn_123",
      "failureReason": "issuer_decline",
      "risk": 68,
      "recoverability": 75,
      "recommendedAction": "switch_payment_method"
    }
  ],
  "summary": {
    "total": 100,
    "actionable": 87,
    "skipped": 5,
    "blocked": 8
  }
}
```

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Success |
| `1` | General error |
| `2` | Invalid arguments |
| `3` | Configuration error (missing credentials, etc.) |
| `4` | Database error |
| `5` | Provider error (Razorpay, SMTP, etc.) |

## Development

```bash
# Run from source (no build)
cd packages/cli
pnpm dev -- <command> [args]

# Build bundled binary
pnpm bundle

# Type check
pnpm typecheck
```

## Next Steps

- [Installation](/cli/installation) — Detailed setup
- [Configuration](/cli/configuration) — All environment variables
- [Commands](/cli/commands) — Individual command references
- [Live Recovery](/cli/live-recovery) — Real payment execution
- [JSON Output](/cli/json-output) — Integration patterns