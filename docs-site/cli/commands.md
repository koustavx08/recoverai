---
title: CLI Commands
description: Complete reference for all RecoverAI CLI commands
---

# CLI Commands

All commands support `--json` for machine-readable output and `--file` for custom data.

## Command Index

| Command | Purpose | Live Execution |
|---------|---------|----------------|
| [`init`](/cli/commands/init) | Initialize database | — |
| [`ingest`](/cli/commands/ingest) | Load transactions from file | — |
| [`analyze`](/cli/commands/analyze) | Risk analysis & ranking | — |
| [`agent`](/cli/commands/agent) | Run single pipeline stage | — |
| [`pipeline run`](/cli/commands/pipeline-run) | Full 6-stage pipeline | Simulated only |
| [`recover`](/cli/commands/recover) | Execute recovery for one txn | ✅ With `--live` |
| [`approve`](/cli/commands/approve) | Approve pending execution | ✅ |
| [`check`](/cli/commands/check) | Check provider payment status | ✅ |
| [`report`](/cli/commands/report) | Portfolio recovery report | — |
| [`simulate`](/cli/commands/simulate) | Test payment simulator | — |
| [`user`](/cli/commands/user) | Manage dashboard users | — |
| [`audit verify`](/cli/commands/audit-verify) | Verify audit log integrity | — |

## Common Patterns

### Use Sample Data (Default)

```bash
recoverai analyze
recoverai pipeline run --transaction txn_00002
```

### Use Your Own Data

```bash
recoverai ingest --file payments.csv
recoverai analyze --file payments.csv
recoverai pipeline run --file payments.json --transaction txn_123
```

### JSON Output

```bash
recoverai analyze --json
recoverai report --format json
recoverai pipeline run --transaction txn_00002 --json
```

### Reproducible Simulation

```bash
recoverai pipeline run --transaction txn_00002 --seed 42
recoverai simulate --seed 12345
```

## Quick Reference Cards

### Data Commands

```bash
# Initialize database
recoverai init

# Load data
recoverai ingest --file data.csv

# Analyze risk
recoverai analyze [--file data.csv] [--json]
```

### Pipeline Commands

```bash
# Single stage
recoverai agent --stage diagnosis --transaction txn_00002

# Full pipeline (always simulated)
recoverai pipeline run [--transaction txn_00002] [--file data.json]

# Live recovery (single transaction)
recoverai recover --transaction txn_00007 --live --email customer@example.com
```

### Execution Commands

```bash
# Approve pending
recoverai approve exec_abc123 --approver ops@merchant.com

# Check provider
recoverai check exec_abc123
```

### Reporting

```bash
# Portfolio report
recoverai report [--format json]

# Simulator testing
recoverai simulate [--count 100] [--seed 42]
```

### Administration

```bash
# User management
recoverai user add --email user@merchant.com --merchant merchant_001
recoverai user reset-password --email user@merchant.com

# Audit
recoverai audit verify [--verbose] [--json]
```

## Global Flags

| Flag | Applies To | Description |
|------|------------|-------------|
| `--file <path>` | `analyze`, `pipeline run`, `ingest` | Input data file |
| `--json` | All commands | JSON output |
| `--seed <n>` | `pipeline run`, `simulate` | Simulation seed |
| `--help` | All commands | Command help |
| `--version` | All commands | Version info |

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Success |
| `1` | General error |
| `2` | Invalid arguments |
| `3` | Configuration error |
| `4` | Database error |
| `5` | Provider error |

## Getting Help

```bash
# General help
recoverai --help
recoverai <command> --help

# Examples
recoverai pipeline run --help
recoverai recover --help
```