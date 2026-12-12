---
title: recoverai report
description: Generate portfolio recovery report
---

# recoverai report

Generates a portfolio-level report showing simulated and live recovery metrics.

## Usage

```bash
recoverai report [options]
```

## Options

| Option | Description |
|--------|-------------|
| `--format <type>` | Output format: `table` (default), `json`, `csv` |
| `--merchant <id>` | Filter by merchant |
| `--from <date>` | Start date (ISO 8601) |
| `--to <date>` | End date (ISO 8601) |
| `--json` | Shortcut for `--format json` |

## Examples

```bash
# Default table report
recoverai report

# JSON for integration
recoverai report --format json

# CSV export
recoverai report --format csv > report.csv

# Date range
recoverai report --from 2024-01-01 --to 2024-01-31

# Single merchant
recoverai report --merchant merchant_001
```

## Table Output

```text
📊 Portfolio Report
┌─────────────────────────────┬──────────┬──────────┐
│ Metric                      │ Simulated │ Live     │
├─────────────────────────────┼──────────┼──────────┤
│ Total Transactions          │ 1,247    │ 1,247    │
│ Actionable                  │ 892      │ 892      │
│ Skipped (succeeded)         │ 234      │ 234      │
│ Blocked (retry cap)         │ 121      │ 121      │
├─────────────────────────────┼──────────┼──────────┤
│ Executions                  │ 847      │ 23       │
│ Successful                  │ 534      │ 14       │
│ Failed                      │ 313      │ 5        │
│ Pending                     │ 0        │ 4        │
├─────────────────────────────┼──────────┼──────────┤
│ Simulated Recovered Revenue │ $124,530 │ —        │
│ Live Confirmed Revenue      │ —        │ $18,240  │
│ Pending Live Revenue        │ —        │ $4,100   │
└─────────────────────────────┴──────────┴──────────┘
```

## JSON Output

```json
{
  "period": { "from": "2024-01-01", "to": "2024-01-31" },
  "merchantId": "merchant_001",
  "transactions": {
    "total": 1247,
    "actionable": 892,
    "skipped": 234,
    "blocked": 121
  },
  "simulated": {
    "executions": 847,
    "successful": 534,
    "failed": 313,
    "recoveredRevenue": 12453000
  },
  "live": {
    "executions": 23,
    "successful": 14,
    "failed": 5,
    "pending": 4,
    "confirmedRevenue": 1824000,
    "pendingRevenue": 410000
  },
  "byAction": {
    "retry": { "simulated": 312, "live": 0 },
    "switch_payment_method": { "simulated": 187, "live": 0 },
    "payment_link": { "simulated": 245, "live": 14 },
    "manual_followup": { "simulated": 103, "live": 9 }
  },
  "byFailureReason": {
    "insufficient_funds": { "total": 342, "recovered": 156 },
    "card_expired": { "total": 287, "recovered": 234 },
    "issuer_decline": { "total": 198, "recovered": 98 },
    "timeout": { "total": 156, "recovered": 112 }
  }
}
```

## Key Metrics

| Metric | Description |
|--------|-------------|
| **Simulated Recovered Revenue** | Sum of successful simulated executions (not real money) |
| **Live Confirmed Revenue** | Provider-confirmed payments only (`check` returned `paid`) |
| **Pending Live Revenue** | Live executions awaiting provider confirmation |
| **Recovery Rate** | Successful / Executions (per action type) |

## Revenue Recognition Rules

| Execution Type | Counts as Revenue? |
|----------------|-------------------|
| Simulated (any) | ❌ No |
| Live `payment_link` — `check` = paid | ✅ Yes |
| Live `payment_link` — `check` = pending | ⏳ Pending |
| Live `payment_link` — `check` = expired | ❌ No |
| Live `manual_followup` | ❌ No (no provider confirmation) |

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Success |
| `4` | Database error |

## Notes

- Amounts in cents (divide by 100 for dollars)
- Live revenue only counted after `recoverai check` confirms payment
- Simulated revenue is for estimation/planning only
- Filter by merchant for multi-tenant deployments