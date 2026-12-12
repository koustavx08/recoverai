---
title: recoverai analyze
description: Run deterministic risk analysis on transactions
---

# recoverai analyze

Runs the deterministic risk analysis pipeline (Detection + Prioritization) on transactions. No LLM required.

## Usage

```bash
recoverai analyze [options]
```

## Options

| Option | Description |
|--------|-------------|
| `--file <path>` | Input JSON/CSV file (default: bundled sample data) |
| `--json` | Output JSON instead of table |
| `--merchant <id>` | Filter by merchant ID |

## What It Does

1. **Detection** — Classifies each transaction:
   - `actionable` — Retryable, under retry cap
   - `skipped` — Already succeeded
   - `blocked` — Non-retryable or retry cap exceeded

2. **Prioritization** — Scores actionable transactions:
   - **Risk (0-100)** — Revenue at stake × urgency
   - **Recoverability (0-100)** — Likelihood of recovery

## Examples

```bash
# Analyze sample data
recoverai analyze

# Analyze your data
recoverai analyze --file payments.csv

# JSON output
recoverai analyze --file payments.json --json

# Filter by merchant
recoverai analyze --merchant merchant_001
```

## Table Output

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

Summary: 5 total, 4 actionable, 1 skipped, 0 blocked
```

## JSON Output

```json
{
  "transactions": [
    {
      "id": "txn_00001",
      "merchantId": "merchant_001",
      "amount": 14999,
      "currency": "USD",
      "detection": {
        "decision": "actionable",
        "retryable": true,
        "retryCount": 0,
        "maxRetries": 3
      },
      "prioritization": {
        "risk": 87,
        "recoverability": 72,
        "factors": {
          "amount": 30,
          "urgency": 57,
          "retryPenalty": 0,
          "baseRecoverability": 70,
          "evidenceBonus": 0,
          "historyBonus": 2
        }
      },
      "recommendedAction": "manual_followup"
    }
  ],
  "summary": {
    "total": 5,
    "actionable": 4,
    "skipped": 1,
    "blocked": 0
  }
}
```

## Failure Reason Classification

| Processor Code | Internal Reason | Retryable |
|----------------|-----------------|-----------|
| `insufficient_funds` | `insufficient_funds` | ✅ |
| `card_expired` | `card_expired` | ✅ |
| `card_declined` | `issuer_decline` | ✅ |
| `timeout` | `timeout` | ✅ |
| `processing_error` | `processing_error` | ✅ |
| `fraud_suspected` | `fraud_suspected` | ❌ |
| `stolen_card` | `stolen_card` | ❌ |
| `invalid_cvc` | `invalid_cvc` | ❌ |

## Recommended Actions

| Failure Reason | Primary Action | Fallback Actions |
|----------------|----------------|------------------|
| `insufficient_funds` | `manual_followup` | `retry`, `payment_link` |
| `card_expired` | `switch_payment_method` | `payment_link` |
| `issuer_decline` | `manual_review` | `retry`, `payment_link` |
| `timeout` | `retry` | — |
| `processing_error` | `retry` | `payment_link` |

## Risk Score Formula

```
risk = min(100, amountScore + urgencyScore - retryPenalty)

amountScore = min(100, (amount / 1000) * 20)  // $1000 = 20 points
urgencyScore = based on created_at (recent = higher)
retryPenalty = retryCount * 10
```

## Recoverability Score Formula

```
recoverability = baseScore + evidenceBonus + historyBonus

baseScore = RETRYABLE_BASE_SCORES[failureReason]
evidenceBonus = hasEvidence ? 15 : 0
historyBonus = hasSuccessfulHistory ? 10 : 0
```

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Success |
| `1` | No transactions found |
| `4` | Database error |

## Notes

- Deterministic — same input always produces same output
- No AI API key required
- Runs in ~10ms per 1000 transactions
- Use `--json` for integration with other tools