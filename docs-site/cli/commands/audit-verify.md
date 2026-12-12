---
title: recoverai audit verify
description: Verify the integrity of the audit log hash chain
---

# recoverai audit verify

Verifies the tamper-evident audit log by recomputing the hash chain and checking for gaps, modifications, or insertions.

## Usage

```bash
recoverai audit verify [options]
```

## Options

| Option | Description |
|--------|-------------|
| `--verbose` | Show detailed event-by-event verification |
| `--json` | Output JSON result |
| `--merchant <id>` | Verify only events for specific merchant |

## Examples

```bash
# Basic verification
recoverai audit verify

# Verbose (shows each event)
recoverai audit verify --verbose

# JSON output
recoverai audit verify --json

# Single merchant
recoverai audit verify --merchant merchant_001
```

## Output (Valid)

```text
✓ Audit log verified: 1,247 events
  Head hash: e4c8b2a1f3d9...
  Chain intact: true
  Gaps detected: 0
  Modified events: 0
```

## Output (Verbose)

```text
Verifying 1,247 events...
  Event 1:   hash=a3f2... prev=0000... ✓
  Event 2:   hash=7b91... prev=a3f2... ✓
  Event 3:   hash=e4c8... prev=7b91... ✓
  ...
  Event 1247: hash=9f2a... prev=e4c8... ✓

✓ All 1,247 events verified
  Head hash: 9f2a3b4c5d6e...
```

## Output (Tampered)

```text
❌ Audit log verification FAILED

Issue: Hash mismatch at sequence 847
  Expected: a3f2b7c9d4e1...
  Actual:   7b91e4d2f8a3...
  Event type: diagnosis.completed
  Transaction: txn_00042
  Timestamp: 2024-01-15T10:30:00Z

⚠️  Event data may have been modified after recording
```

## Output (Gap Detected)

```text
❌ Audit log verification FAILED

Issue: Sequence gap detected
  Missing sequence: 847
  Previous event: 846 (hash: a3f2...)
  Next event:     848 (prevHash: 7b91...)

⚠️  Events may have been deleted
```

## JSON Output (Valid)

```json
{
  "valid": true,
  "eventCount": 1247,
  "headHash": "9f2a3b4c5d6e7f8a...",
  "firstEvent": "2024-01-01T00:00:00Z",
  "lastEvent": "2024-01-15T10:30:00Z",
  "gaps": 0,
  "mismatches": 0,
  "verifiedAt": "2024-01-15T11:00:00Z"
}
```

## JSON Output (Invalid)

```json
{
  "valid": false,
  "eventCount": 1247,
  "headHash": "9f2a3b4c5d6e7f8a...",
  "errors": [
    {
      "type": "hash_mismatch",
      "sequence": 847,
      "expectedHash": "a3f2b7c9d4e1...",
      "actualHash": "7b91e4d2f8a3...",
      "event": {
        "id": "evt_abc123",
        "type": "diagnosis.completed",
        "transactionId": "txn_00042",
        "timestamp": "2024-01-15T10:30:00Z"
      }
    }
  ],
  "verifiedAt": "2024-01-15T11:00:00Z"
}
```

## Hash Chain Algorithm

Each event's hash is computed as:

```
hash = SHA256( JSON.stringify(eventData) + prevHash )
```

Where `eventData` includes all fields except `hash` and `prevHash`.

## Head Hash External Storage

**Critical for deletion detection:** Store the head hash externally after each verification.

```bash
# Get head hash
recoverai audit verify --json | jq -r '.headHash'
# "9f2a3b4c5d6e7f8a..."

# Store securely (e.g., separate system, printed log, HSM)
echo "9f2a3b4c5d6e7f8a..." > /secure/audit-head-hash.txt
```

On next verification, if stored hash ≠ computed head hash, newest events were deleted.

## Automation

```bash
#!/bin/bash
# Daily verification cron job

RESULT=$(recoverai audit verify --json)
VALID=$(echo "$RESULT" | jq -r '.valid')
HEAD_HASH=$(echo "$RESULT" | jq -r '.headHash')

if [ "$VALID" = "false" ]; then
  # Alert on tampering
  echo "$RESULT" | mail -s "ALERT: Audit log tampered" security@company.com
fi

# Compare with stored head hash
STORED_HASH=$(cat /secure/audit-head-hash.txt 2>/dev/null)
if [ "$HEAD_HASH" != "$STORED_HASH" ]; then
  echo "Head hash changed — possible deletion of newest events" | mail -s "ALERT: Audit head hash changed" security@company.com
fi

# Update stored hash
echo "$HEAD_HASH" > /secure/audit-head-hash.txt
```

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Valid (chain intact) |
| `1` | Invalid (tampered, gaps, or mismatches) |
| `4` | Database error |

## Notes

- Run regularly (daily recommended)
- Store head hash externally for deletion detection
- No automatic retention — implement your own archival
- Exported logs can be verified offline with same algorithm