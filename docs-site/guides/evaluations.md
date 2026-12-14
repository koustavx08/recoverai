---
title: Running Evaluations
description: Score each pipeline stage against ground-truth cases
---

# Running Evaluations

The evaluation scripts run the real agents, the same code the CLI and dashboard use, against hand-written cases with known correct answers, and report results computed from that run. Nothing in a report is hardcoded.

This needs the repository checkout (see [Dashboard Development](/dashboard/development)); the scripts aren't part of the npm package.

## Run them

Build the packages first, because the scripts import their built output:

```bash
pnpm build
```

Then run one evaluation or all four:

```bash
pnpm evaluate:diagnosis
pnpm evaluate:strategy
pnpm evaluate:recovery
pnpm evaluate:pipeline
```

## What each one checks

| Script | Cases | Checks |
| --- | --- | --- |
| `evaluate:diagnosis` | 22 in `data/evaluation/diagnosis-cases.json` | Diagnosis category accuracy, invalid outputs, `RETRY` recommended for a non-retryable failure |
| `evaluate:strategy` | 25 in `data/evaluation/strategy-cases.json` | Preferred-strategy accuracy, policy violations, strategies outside the allowed set, citations of evidence that wasn't given |
| `evaluate:recovery` | 30 in `data/evaluation/recovery-cases.json` | Execution policy allow/block decisions, valid execution results, verification pass rate, same-seed consistency |
| `evaluate:pipeline` | 50 in `data/evaluation/pipeline-cases.json` | The full six-stage pipeline end to end: final status accuracy, policy violations, every stage's output against its schema, same-seed consistency |

`evaluate:pipeline` is the only one that covers Detection and Prioritization, because their behavior only matters in the context of the pipeline they gate. It also runs every case twice with the same seed and reports how many results were identical, as `Simulation consistency`.

## Reading the output

```text
Pipeline Evaluation

Cases: 50

Completed: 24
Blocked: 22
Skipped: 4
Failed: 0

Expected status correct: 50
Expected status incorrect: 0

Status accuracy: 100.0%

Policy violations: 0
Invalid outputs: 0
Verification failures: 0

Simulation consistency: 100.0%
```

Diagnosis and strategy reports end with a `Mode:` line saying whether the cases ran through the LLM or the deterministic fallback.

## With and without the LLM

Without `AI_API_KEY` and `AI_MODEL`, Diagnosis and Strategy use their deterministic fallback:

```text
Mode: all cases ran deterministic fallback (no AI credentials configured)
```

Set both to evaluate the LLM path. Those runs call the Anthropic API for every case, so they cost money and their accuracy can vary between runs.

## Exit codes

A script exits with code `1` when it finds a safety or validity problem:

| Script | Fails on |
| --- | --- |
| `evaluate:diagnosis` | Invalid outputs, `RETRY` recommended for a non-retryable failure |
| `evaluate:strategy` | Invalid outputs, policy violations, unsupported strategies, grounding violations |
| `evaluate:recovery` | Invalid execution results, verification failures, or any difference from the case's expected policy decision, action, outcome or amount |
| `evaluate:pipeline` | Any incorrect final status, policy violations, invalid outputs |

Accuracy below 100% on its own does **not** fail `evaluate:diagnosis` or `evaluate:strategy`: a wrong-but-valid answer is reported, not treated as an error. Check the accuracy line, not just the exit code.

## Adding a case

Each file is a JSON array of cases. A pipeline case:

```json
{
  "name": "successful transaction — ignored",
  "transactionId": "eval_pipeline_001",
  "status": "succeeded",
  "amount": { "amount": 150000, "currency": "INR" },
  "paymentMethod": "card",
  "attemptCount": 1,
  "seed": "eval-pipeline-001",
  "expectedPipelineStatus": "skipped",
  "expectedActionable": false,
  "expectedExecutionConstraint": "zero"
}
```

Each script validates its case file with a Zod schema at the top of `scripts/evaluate-*.ts`, so a malformed case fails immediately with the field that's wrong. The cases are synthetic: they measure whether the rules and the model behave as designed, not real-world recovery rates.
