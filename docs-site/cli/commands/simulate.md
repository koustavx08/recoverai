---
title: recoverai simulate
description: Exercise the payment simulator with synthetic charges
---

# recoverai simulate

Runs the payment simulator against synthetic transactions to test recovery probabilities and calibrate expectations.

## Usage

```bash
recoverai simulate [options]
```

## Options

| Option | Description |
|--------|-------------|
| `--count <n>` | Number of synthetic transactions (default: 100) |
| `--seed <n>` | Random seed for reproducibility (default: 42) |
| `--action <name>` | Test specific action only |
| `--failure <reason>` | Test specific failure reason only |
| `--json` | Output JSON |

## Examples

```bash
# Default: 100 transactions, seed 42
recoverai simulate

# 1000 transactions, custom seed
recoverai simulate --count 1000 --seed 12345

# Test specific action
recoverai simulate --action payment_link --count 500

# Test specific failure
recoverai simulate --failure card_expired --count 500

# JSON output
recoverai simulate --json
```

## Output (Table)

```text
🎲 Simulation Results (100 transactions, seed=42)

Overall Success Rate: 52%

By Action:
┌──────────────────────────┬────────┬──────────┬─────────┐
│ Action                   │ Trials │ Successes │ Rate    │
├──────────────────────────┼────────┼──────────┼─────────┤
│ retry                    │ 28     │ 12       │ 42.9%   │
│ switch_payment_method    │ 22     │ 18       │ 81.8%   │
│ payment_link             │ 25     │ 16       │ 64.0%   │
│ manual_followup          │ 25     │ 11       │ 44.0%   │
└──────────────────────────┴────────┴──────────┴─────────┘

By Failure Reason:
┌──────────────────────┬────────┬──────────┬─────────┐
│ Failure Reason       │ Trials │ Successes │ Rate    │
├──────────────────────┼────────┼──────────┼─────────┤
│ insufficient_funds   │ 28     │ 14       │ 50.0%   │
│ card_expired         │ 22     │ 17       │ 77.3%   │
│ issuer_decline       │ 25     │ 11       │ 44.0%   │
│ timeout              │ 25     │ 18       │ 72.0%   │
└──────────────────────┴────────┴──────────┴─────────┘

Action × Failure Matrix:
┌──────────────────────┬─────────┬──────────────┬────────┬──────────────┐
│ Failure \ Action     │ retry   │ switch_pm    │ paylnk │ manual_fup   │
├──────────────────────┼─────────┼──────────────┼────────┼──────────────┤
│ insufficient_funds   │ 35.7%   │ 14.3%        │ 57.1%  │ 42.9%        │
│ card_expired         │ 9.1%    │ 86.4%        │ 72.7%  │ 27.3%        │
│ issuer_decline       │ 28.0%   │ 40.0%        │ 52.0%  │ 32.0%        │
│ timeout              │ 76.0%   │ 12.0%        │ 16.0%  │ 8.0%         │
└──────────────────────┴─────────┴──────────────┴────────┴──────────────┘
```

## JSON Output

```json
{
  "seed": 42,
  "count": 100,
  "overallSuccessRate": 0.52,
  "byAction": {
    "retry": { "trials": 28, "successes": 12, "rate": 0.429 },
    "switch_payment_method": { "trials": 22, "successes": 18, "rate": 0.818 },
    "payment_link": { "trials": 25, "successes": 16, "rate": 0.64 },
    "manual_followup": { "trials": 25, "successes": 11, "rate": 0.44 }
  },
  "byFailureReason": {
    "insufficient_funds": { "trials": 28, "successes": 14, "rate": 0.5 },
    "card_expired": { "trials": 22, "successes": 17, "rate": 0.773 },
    "issuer_decline": { "trials": 25, "successes": 11, "rate": 0.44 },
    "timeout": { "trials": 25, "successes": 18, "rate": 0.72 }
  },
  "matrix": {
    "insufficient_funds": {
      "retry": 0.357,
      "switch_payment_method": 0.143,
      "payment_link": 0.571,
      "manual_followup": 0.429
    },
    "card_expired": {
      "retry": 0.091,
      "switch_payment_method": 0.864,
      "payment_link": 0.727,
      "manual_followup": 0.273
    }
  }
}
```

## Simulation Probabilities (Configurable)

The simulator uses fixed probabilities (in `packages/integrations/src/simulator.ts`):

| Action \ Failure | insufficient_funds | card_expired | issuer_decline | timeout |
|------------------|-------------------|--------------|----------------|---------|
| `retry` | 35% | 10% | 25% | 70% |
| `switch_payment_method` | 15% | 85% | 40% | 10% |
| `payment_link` | 60% | 75% | 50% | 20% |
| `manual_followup` | 45% | 30% | 35% | 15% |

## Use Cases

- **Calibrate expectations** — Know typical recovery rates before live campaigns
- **Test strategy changes** — Modify probabilities, re-run simulation
- **A/B test actions** — Compare `payment_link` vs `switch_payment_method` for each failure type
- **Capacity planning** — Estimate live execution volume

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Success |
| `4` | Database error (not used — simulator is in-memory) |

## Notes

- Pure in-memory — no database writes
- Deterministic with `--seed`
- Probabilities are estimates — real-world may vary
- Use for planning, not guarantees