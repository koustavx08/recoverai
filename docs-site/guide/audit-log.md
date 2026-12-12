---
title: Audit Log
description: Tamper-evident audit logging with hash chaining
---

# Audit Log

Every decision in RecoverAI is recorded in an append-only, hash-chained audit log. This provides tamper-evidence and a complete decision trail.

## How It Works

### Hash Chain

Each audit event contains:
- **Event data** (what happened, when, transaction, stage, etc.)
- **Current hash** — SHA-256 of (event data + previous hash)
- **Previous hash** — Links to the prior event

```text
Event 1: { data: "...", hash: "a3f2...", prevHash: "0000..." }
Event 2: { data: "...", hash: "7b91...", prevHash: "a3f2..." }
Event 3: { data: "...", hash: "e4c8...", prevHash: "7b91..." }
```

### Verification

```bash
npx recoverai audit verify
```

Recalculates the entire chain and reports:
- ✅ **Valid** — All hashes match, no gaps
- ❌ **Tampered** — Hash mismatch at event N
- ❌ **Deleted** — Gap in sequence (missing events)
- ❌ **Inserted** — Unexpected event in sequence

## Event Types

| Event | Stage | Description |
|-------|-------|-------------|
| `pipeline.started` | — | Pipeline initiated for transaction |
| `detection.completed` | 1 | Detection decision recorded |
| `prioritization.completed` | 2 | Risk/recoverability scores |
| `diagnosis.completed` | 3 | Failure reason, recoverability, evidence |
| `strategy.completed` | 4 | Chosen action, reasoning, policy check |
| `recovery.executed` | 5 | Execution result (simulated/live) |
| `verification.completed` | 6 | Verification checks and result |
| `execution.approved` | — | Human approval recorded |
| `execution.checked` | — | Provider confirmation checked |

## Event Schema

```json
{
  "id": "evt_abc123",
  "type": "diagnosis.completed",
  "transactionId": "txn_00002",
  "merchantId": "merchant_001",
  "timestamp": "2024-01-15T10:30:00.123Z",
  "data": {
    "stage": "diagnosis",
    "failureReason": "card_expired",
    "recoverable": true,
    "confidence": 92,
    "evidence": ["processor_response_code=card_expired", "retry_count=0"]
  },
  "hash": "a3f2b7c9...",
  "prevHash": "7b91e4d2...",
  "sequence": 42
}
```

## CLI Commands

### Verify Integrity

```bash
# Full verification
npx recoverai audit verify

# Verbose output
npx recoverai audit verify --verbose

# JSON output
npx recoverai audit verify --json
```

### Query Events

```bash
# All events for a transaction
npx recoverai audit log --transaction txn_00002

# Events by type
npx recoverai audit log --type diagnosis.completed

# Date range
npx recoverai audit log --from 2024-01-01 --to 2024-01-31

# Export to file
npx recoverai audit log --json > audit-export.json
```

## Dashboard Audit Log

Visit `/dashboard/audit-log` for a visual interface:

- **Filterable table** — By event type, transaction, date
- **Hash chain visualization** — See the link between events
- **Verify button** — Runs `audit verify` and shows result
- **Event detail modal** — Full JSON payload for each event

## Tamper Detection Scenarios

### 1. Modified Event Data

```text
Original:  { "failureReason": "card_expired", ... }
Modified:  { "failureReason": "insufficient_funds", ... }
Result:    ❌ Hash mismatch at sequence 42
```

### 2. Deleted Event

```text
Sequence:  40, 41, 43, 44  (42 missing)
Result:    ❌ Gap detected at sequence 42
```

### 3. Inserted Event

```text
Sequence:  40, 41, 42, 42.5, 43  (unexpected 42.5)
Result:    ❌ Unexpected sequence number
```

### 4. Reordered Events

```text
Sequence:  40, 42, 41, 43
Result:    ❌ Hash chain broken (42's prevHash ≠ 41's hash)
```

## Head Hash External Storage

**Critical for deletion detection:** The latest (head) hash must be stored externally to detect deletion of the newest events.

```bash
# Get current head hash
npx recoverai audit verify --json | jq '.headHash'
# "e4c8b2a1..."

# Store this securely (e.g., in a separate system, printed log, etc.)
```

On next verification, if the head hash doesn't match the stored value, the newest events were deleted.

## Database Schema

```sql
CREATE TABLE audit_events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  transaction_id TEXT,
  merchant_id TEXT NOT NULL,
  timestamp DATETIME NOT NULL,
  data JSON NOT NULL,
  hash TEXT NOT NULL,
  prev_hash TEXT NOT NULL,
  sequence INTEGER NOT NULL UNIQUE
);

CREATE INDEX idx_audit_transaction ON audit_events(transaction_id);
CREATE INDEX idx_audit_merchant ON audit_events(merchant_id);
CREATE INDEX idx_audit_sequence ON audit_events(sequence);
```

## Retention

**No automatic retention policy.** Audit logs are append-only by design. Implement your own retention strategy:

```bash
# Example: Archive events older than 1 year
# (Run via cron, after exporting head hash)
DELETE FROM audit_events WHERE timestamp < '2023-01-01';
```

## Compliance Notes

- **Immutability** — Hash chain makes tampering detectable
- **Completeness** — Sequence numbers detect gaps
- **Attribution** — Each event tied to transaction, merchant, timestamp
- **Verification** — Independent `audit verify` command
- **Export** — JSON export for external audit

## Best Practices

1. **Run `audit verify` regularly** — Daily cron job
2. **Store head hash externally** — After each verification
3. **Export periodically** — Keep offline backups
4. **Monitor verification failures** — Alert on any mismatch
5. **Don't delete events** — Archive instead if needed
6. **Use in compliance workflows** — Feed to SIEM, audit systems