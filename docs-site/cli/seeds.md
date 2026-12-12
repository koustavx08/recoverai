---
title: Reproducible Seeds
description: Make simulation deterministic with seed values
---

# Reproducible Seeds

The RecoverAI simulator uses a seeded pseudo-random number generator. The same transaction + strategy + seed always produces the same result.

## Why Seeds Matter

| Benefit | Description |
|---------|-------------|
| **Reproducible testing** | Same inputs = same outputs, always |
| **Regression detection** | Compare results across code changes |
| **Debugging** | Reproduce exact simulation conditions |
| **A/B testing** | Fair comparison of strategy changes |

## Usage

### CLI Commands

```bash
# Pipeline run with custom seed
recoverai pipeline run --transaction txn_00002 --seed 12345

# Simulator with custom seed
recoverai simulate --seed 98765 --count 1000

# Default seed is 42
recoverai pipeline run --transaction txn_00002  # Uses seed 42
```

### Programmatic

```typescript
import { simulateRecovery } from '@recoverai/integrations'

const result = simulateRecovery({
  action: 'payment_link',
  failureReason: 'card_expired',
  seed: 12345  // Deterministic
})
```

## How It Works

### Seed → PRNG

```typescript
// Simplified internal implementation
function createSeededRNG(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296  // Returns 0-1
  }
}
```

### Simulation Decision

```typescript
function simulateRecovery(action, failureReason, seed) {
  const rng = createSeededRNG(seed)
  const probability = SIMULATION_PROBABILITIES[action][failureReason]
  return rng() < probability  // Deterministic!
}
```

## Verification

```bash
# Run twice with same seed — identical results
recoverai pipeline run --transaction txn_00002 --seed 42
recoverai pipeline run --transaction txn_00002 --seed 42

# Different seeds — different results (usually)
recoverai pipeline run --transaction txn_00002 --seed 42
recoverai pipeline run --transaction txn_00002 --seed 43
```

## Best Practices

### Testing

```bash
# CI: Fixed seed for consistent test results
recoverai pipeline run --transaction txn_00002 --seed 42 --json > expected.json

# Later: Compare
diff expected.json <(recoverai pipeline run --transaction txn_00002 --seed 42 --json)
```

### Experimentation

```bash
# Test strategy change with same seed
recoverai pipeline run --transaction txn_00002 --seed 42  # Before change
# ... modify code ...
recoverai pipeline run --transaction txn_00002 --seed 42  # After change
# Compare: only strategy changes should affect result
```

### Debugging

```bash
# Reproduce a specific simulation outcome
recoverai pipeline run --transaction txn_00002 --seed 42 --json > debug.json
# Share debug.json with team — they get exact same result
```

## Seed Scope

| Command | Seed Affects |
|---------|--------------|
| `pipeline run` | Recovery stage simulation only |
| `simulate` | All simulator trials |
| `recover --live` | **Not used** — real providers |

## Default Seed

**Default: `42`**

Chosen for:
- Cultural reference (Hitchhiker's Guide)
- Non-zero, non-power-of-two
- Good distribution in LCG

## Changing Default

```bash
# Shell alias
alias recoverai='recoverai --seed 12345'

# Or wrapper script
#!/bin/bash
recoverai "$@" --seed "${RECOVERAI_SEED:-42}"
```

## Statistical Properties

With default LCG (Linear Congruential Generator):
- Period: 2^32
- Uniform distribution
- Sufficient for simulation (not cryptographic)

For cryptographic needs, use external randomness source.

## Notes

- **Seeds are per-command** — Not persisted globally
- **Same seed ≠ same outcome across versions** — Probabilities may change
- **Document seeds in tests** — `// seed: 42 reproduces issue #123`
- **Live recovery ignores seed** — Real provider calls