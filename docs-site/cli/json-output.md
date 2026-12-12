---
title: JSON Output
description: Machine-readable output for integration and automation
---

# JSON Output

All RecoverAI commands support `--json` flag for machine-readable output, enabling integration with scripts, CI/CD, and other tools.

## Usage

```bash
recoverai <command> --json [other options]
```

## Common Patterns

### Piping to jq

```bash
# Get high-risk transactions
recoverai analyze --json | jq '.transactions[] | select(.prioritization.risk > 80)'

# Extract execution IDs for approval
recoverai recover --transaction txn_00002 --live --email x@y.com --json | jq -r '.executionId'

# Check all pending executions
recoverai audit log --type recovery.executed --status pending --json | jq -r '.[].id' | xargs -I {} recoverai check {}
```

### Saving to File

```bash
recoverai report --format json > portfolio-report.json
recoverai analyze --file data.csv --json > analysis-$(date +%Y%m%d).json
```

### CI/CD Integration

```yaml
# .github/workflows/analyze.yml
- name: Analyze payments
  run: |
    RESULT=$(recoverai analyze --file payments.csv --json)
    HIGH_RISK=$(echo "$RESULT" | jq '[.transactions[] | select(.prioritization.risk > 80)] | length')
    echo "high_risk_count=$HIGH_RISK" >> $GITHUB_OUTPUT
    if [ "$HIGH_RISK" -gt 10 ]; then
      echo "⚠️ $HIGH_RISK high-risk transactions detected"
      exit 1
    fi
```

## Output Schemas

### analyze --json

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

### pipeline run --json

```json
{
  "executionId": "exec_abc123",
  "transactionId": "txn_00002",
  "merchantId": "merchant_001",
  "stages": {
    "detection": { "decision": "actionable", "retryable": true, "retryCount": 0 },
    "prioritization": { "risk": 45, "recoverability": 85 },
    "diagnosis": {
      "failureReason": "card_expired",
      "recoverable": true,
      "confidence": 92,
      "evidence": ["processor_response_code=card_expired"]
    },
    "strategy": {
      "action": "switch_payment_method",
      "reasoning": "Customer has alt payment history",
      "confidence": 90,
      "policy": { "allowed": true, "requiresApproval": false }
    },
    "recovery": {
      "success": true,
      "provider": "simulator",
      "simulated": true,
      "seed": 42
    },
    "verification": {
      "passed": true,
      "checks": [{ "name": "amount_matches", "passed": true }]
    }
  },
  "status": "completed",
  "completedAt": "2024-01-15T10:30:00.456Z"
}
```

### recover --json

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

### report --format json

```json
{
  "period": { "from": "2024-01-01", "to": "2024-01-31" },
  "merchantId": "merchant_001",
  "transactions": { "total": 1247, "actionable": 892, "skipped": 234, "blocked": 121 },
  "simulated": { "executions": 847, "successful": 534, "failed": 313, "recoveredRevenue": 12453000 },
  "live": { "executions": 23, "successful": 14, "failed": 5, "pending": 4, "confirmedRevenue": 1824000 },
  "byAction": { "payment_link": { "simulated": 245, "live": 14 } },
  "byFailureReason": { "card_expired": { "total": 287, "recovered": 234 } }
}
```

### audit verify --json

```json
{
  "valid": true,
  "eventCount": 1247,
  "headHash": "9f2a3b4c5d6e7f8a...",
  "gaps": 0,
  "mismatches": 0
}
```

### audit log --json

```json
[
  {
    "id": "evt_abc123",
    "type": "diagnosis.completed",
    "transactionId": "txn_00002",
    "merchantId": "merchant_001",
    "timestamp": "2024-01-15T10:30:00.123Z",
    "data": { "stage": "diagnosis", "failureReason": "card_expired" },
    "hash": "a3f2b7c9...",
    "prevHash": "7b91e4d2...",
    "sequence": 42
  }
]
```

## Error Output (JSON)

When `--json` is used, errors also return JSON:

```json
{
  "error": {
    "code": "TRANSACTION_NOT_FOUND",
    "message": "Transaction txn_99999 not found",
    "details": { "transactionId": "txn_99999" }
  }
}
```

## Exit Codes with JSON

| Code | JSON Output |
|------|-------------|
| `0` | Success response |
| `1` | Error response with `error` field |
| `2` | Usage error |
| `3` | Config error |
| `4` | Database error |
| `5` | Provider error |

## Best Practices

1. **Always check exit code** — Don't rely on JSON alone
2. **Use jq for parsing** — Robust JSON processing
3. **Version your schemas** — Track output format changes
4. **Handle nulls** — Some fields may be absent
5. **Stream large outputs** — Use `--json` with `jq -c` for streaming

```bash
# Stream large result sets
recoverai audit log --json | jq -c '.[]' | while read -r event; do
  echo "$event" | process-event
done
```

## TypeScript Types

For TypeScript integration, types are available in `@recoverai/core`:

```typescript
import type { AnalysisResult, PipelineResult, AuditEvent } from '@recoverai/core'

const result = JSON.parse(stdout) as AnalysisResult
```