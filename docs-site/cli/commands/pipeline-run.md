---
title: recoverai pipeline run
description: Execute the full six-stage recovery pipeline
---

# recoverai pipeline run

Runs the complete six-stage pipeline on one transaction or a batch. Always simulated.

## Usage

```bash
recoverai pipeline run [options]
```

## Options

| Option | Description |
|--------|-------------|
| `--transaction <id>` | Run pipeline for single transaction |
| `--file <path>` | Input JSON/CSV file (default: bundled sample data) |
| `--seed <number>` | Simulation seed (default: 42) |
| `--json` | Output JSON |

## Examples

```bash
# Single transaction
recoverai pipeline run --transaction txn_00002

# All transactions in sample data
recoverai pipeline run

# All transactions in custom file
recoverai pipeline run --file payments.json

# Custom seed
recoverai pipeline run --transaction txn_00002 --seed 12345

# JSON output
recoverai pipeline run --transaction txn_00002 --json
```

## Pipeline Stages

```
1. Detection       → Is this revenue at risk?
2. Prioritization  → Risk & recoverability scores
3. Diagnosis       → Why did it fail? Recoverable?
4. Strategy        → What action to take?
5. Recovery        → Execute (simulated)
6. Verification    → Is result consistent?
```

## Output (Single Transaction)

```text
🔄 Pipeline: txn_00002
  Detection        → actionable (retryable, under cap)
  Prioritization   → risk=45, recoverability=85
  Diagnosis        → card_expired, recoverable=true, confidence=92
    Evidence: ["processor_response_code=card_expired", "retry_count=0"]
  Strategy         → switch_payment_method (policy: allowed)
    Candidates: [switch_payment_method, payment_link]
    Reasoning: Customer has paid with alternative method before
  Recovery         → simulated: success (seed=42)
    Provider: simulator, response: approved
  Verification     → passed
    Checks: [provider_confirmed=false, amount_matches=true, idempotent=true, policy_consistent=true]
✓ Completed: switch_payment_method → verified
```

## Output (Batch)

```text
🔄 Pipeline batch: 4 transactions
  txn_00001 → manual_followup → completed
  txn_00002 → switch_payment_method → completed
  txn_00003 → manual_review → blocked (policy)
  txn_00004 → retry → completed

Summary: 4 completed, 0 failed, 1 blocked
```

## JSON Output

```json
{
  "executionId": "exec_abc123",
  "transactionId": "txn_00002",
  "merchantId": "merchant_001",
  "stages": {
    "detection": {
      "decision": "actionable",
      "retryable": true,
      "retryCount": 0,
      "maxRetries": 3
    },
    "prioritization": {
      "risk": 45,
      "recoverability": 85,
      "factors": { "amount": 15, "urgency": 30, "retryPenalty": 0, "baseRecoverability": 85 }
    },
    "diagnosis": {
      "failureReason": "card_expired",
      "recoverable": true,
      "confidence": 92,
      "evidence": ["processor_response_code=card_expired", "retry_count=0"],
      "reasoning": "Card expired failures are highly recoverable via payment method switch"
    },
    "strategy": {
      "action": "switch_payment_method",
      "reasoning": "Customer has paid with alternative method before; high recoverability",
      "confidence": 90,
      "policy": { "allowed": true, "requiresApproval": false }
    },
    "recovery": {
      "success": true,
      "provider": "simulator",
      "simulated": true,
      "seed": 42,
      "providerResponse": "approved"
    },
    "verification": {
      "passed": true,
      "checks": [
        { "name": "provider_confirmed", "passed": false, "detail": "simulated run" },
        { "name": "amount_matches", "passed": true, "detail": "14999 == 14999" },
        { "name": "idempotency", "passed": true, "detail": "no duplicate exec" },
        { "name": "policy_consistent", "passed": true, "detail": "policy unchanged" }
      ]
    }
  },
  "status": "completed",
  "completedAt": "2024-01-15T10:30:00.456Z"
}
```

## Status Values

| Status | Meaning |
|--------|---------|
| `completed` | All stages passed, verification passed |
| `failed` | Recovery or verification failed |
| `blocked` | Policy blocked at strategy stage |
| `skipped` | Detection: already succeeded |
| `pending` | Awaiting approval (not in pipeline run — see `recover`) |

## Simulation Details

- **Deterministic** — Same transaction + seed = same result
- **Probabilities** — Based on historical data (configurable)
- **No external calls** — Pure local computation
- **Audit logged** — Every stage recorded in audit log

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Success (even if some transactions blocked/failed) |
| `1` | Transaction not found |
| `4` | Database error |

## Notes

- **Always simulated** — Use `recover` for live execution
- **Batch mode** — Processes all actionable transactions in file
- **Audit trail** — Complete stage-by-stage log in database
- **Use `--seed`** for reproducible testing