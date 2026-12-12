---
title: recoverai ingest
description: Load transactions from JSON or CSV file into the database
---

# recoverai ingest

Loads payment transactions from a JSON or CSV file into the database for analysis.

## Usage

```bash
recoverai ingest --file <path> [options]
```

## Required Options

| Option | Description |
|--------|-------------|
| `--file <path>` | Path to JSON or CSV file |

## Options

| Option | Description |
|--------|-------------|
| `--merchant <id>` | Override merchant_id for all transactions |
| `--json` | Output JSON result |
| `--dry-run` | Validate only, don't insert |

## File Formats

### JSON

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

### CSV

```csv
id,merchant_id,amount,currency,status,processor,processor_response_code,created_at,retry_count
txn_123,merchant_001,14999,USD,failed,stripe,card_declined,2024-01-15T10:30:00Z,0
```

## Required Fields

| Field | Type | Description |
|-------|------|-------------|
| `id` | string | Unique transaction ID |
| `merchant_id` | string | Merchant identifier |
| `amount` | integer | Amount in cents (e.g., 14999 = $149.99) |
| `currency` | string | ISO 4217 currency code |
| `status` | string | `succeeded`, `failed`, `pending` |
| `processor` | string | Payment processor name |
| `processor_response_code` | string | Processor-specific response code |
| `created_at` | string | ISO 8601 timestamp |
| `retry_count` | integer | Number of retry attempts |

## Examples

```bash
# Ingest CSV
recoverai ingest --file payments.csv

# Ingest JSON
recoverai ingest --file payments.json

# Override merchant (for single-merchant files)
recoverai ingest --file data.csv --merchant merchant_001

# Dry run (validate only)
recoverai ingest --file data.csv --dry-run

# JSON output
recoverai ingest --file data.json --json
```

## Output

```text
✓ Ingested 1,247 transactions for merchant_001
  Succeeded: 892
  Failed: 355
  Skipped (duplicates): 12
```

```json
{
  "ingested": 1247,
  "succeeded": 892,
  "failed": 355,
  "skipped": 12,
  "merchantId": "merchant_001"
}
```

## Duplicate Handling

- Transactions with existing `id` are **skipped** (not updated)
- Count reported in output
- Use `recoverai init --force` to clear and re-ingest

## Validation

```bash
# Validate without inserting
recoverai ingest --file data.csv --dry-run

# Common validation errors:
# - Missing required fields
# - Invalid amount (not integer cents)
# - Invalid ISO timestamp
# - Unknown currency code
# - Duplicate IDs in input file
```

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Success |
| `1` | Validation error |
| `2` | Missing `--file` argument |
| `4` | Database error |

## Notes

- Amounts stored as integer cents (avoid floating point)
- Timestamps must be ISO 8601 (UTC recommended)
- Processor response codes mapped to internal failure reasons
- Large files: batches of 500 for performance