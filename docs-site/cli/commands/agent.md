---
title: recoverai agent
description: Run a single pipeline stage against one transaction
---

# recoverai agent

Runs one stage of the six-stage pipeline on its own, against one transaction, and prints that stage's output. Use it to inspect or debug a single agent. To run every stage end to end, use [`pipeline run`](/cli/commands/pipeline-run).

## Usage

```bash
recoverai agent --stage <stage> --transaction <id> [options]
```

## Options

| Option | Description |
|--------|-------------|
| `-s, --stage <stage>` | Stage to run (required, see below) |
| `-t, --transaction <id>` | Transaction to run the stage against (required) |
| `-f, --file <path>` | Input JSON/CSV file (default: bundled sample data) |
| `--json` | Output JSON instead of a formatted report |

## Stages

| Stage | What it does | Uses the AI model? |
|-------|--------------|--------------------|
| `detection` | Is this revenue at risk, and is it actionable? | No, deterministic |
| `prioritization` | Priority and score from risk and recoverability | No, deterministic |
| `diagnosis` | Failure category, recoverability, eligible interventions | Yes, with a deterministic fallback |
| `strategy` | Selects a recovery strategy and checks policy | Yes, with a deterministic fallback |
| `recovery_execution` | Executes the selected strategy | Always simulated |
| `verification` | Checks the execution result and writes the audit event | Always simulated |

`strategy_selection` is accepted as an alias for `strategy`.

`recovery_execution` and `verification` first run diagnosis and strategy for the transaction, because they depend on their output. Like [`pipeline run`](/cli/commands/pipeline-run), they never contact a real payment provider. Use [`recover`](/cli/commands/recover) for live execution.

Diagnosis and strategy use the AI model only when both `AI_API_KEY` and `AI_MODEL` are set (see [Environment Variables](/cli/env-vars)). Without them they fall back to deterministic rules.

## Examples

```bash
# Is this transaction actionable?
recoverai agent --stage detection --transaction txn_00002

# Why did it fail?
recoverai agent --stage diagnosis --transaction txn_00002

# Which strategy would be chosen, as JSON
recoverai agent --stage strategy --transaction txn_00002 --json

# Run a stage against your own data
recoverai agent --stage prioritization --transaction txn_123 --file payments.csv
```

## Output

```text
RecoverAI Diagnosis Agent

  Transaction:             txn_00002
  Amount:                  ₹1,899
  Failure:                 Issuer decline

  Diagnosis category:      issuer_decline
  Recoverability:          LIKELY_RECOVERABLE
  Confidence:              60%
  Retry recommended:       yes (up to 2 more attempt(s))
  Eligible interventions:  ALTERNATE_PAYMENT_METHOD, RECOVERY_LINK, CUSTOMER_NOTIFICATION
```

## Errors

| Situation | Result |
|-----------|--------|
| `--stage` missing | Prints the list of stages, exit code `0` |
| `--transaction` missing | `--transaction <id> is required for --stage <stage>`, exit code `1` |
| Transaction not in the file | Error message, exit code `1` |
