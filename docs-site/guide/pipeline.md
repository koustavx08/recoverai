---
title: The Six-Stage Pipeline
description: Deep dive into RecoverAI's payment recovery pipeline
---

# The Six-Stage Pipeline

Every transaction flows through six deterministic stages. Two stages use an LLM when configured; all gating decisions are rule-based.

## Pipeline Overview

```mermaid
flowchart TD
    A[Transaction Input] --> B[1. Detection]
    B -->|skipped| S1[/Already Succeeded/]
    B -->|blocked| S2[/Non-retryable / Cap Hit/]
    B -->|actionable| C[2. Prioritization]
    C --> D[3. Diagnosis]
    D --> E[4. Strategy]
    E --> F{5. Execution Policy}
    F -->|blocked| S3[/Policy Block/]
    F -->|pending| P[/Awaiting Approval/]
    F -->|no_action| S4[/No Action Needed/]
    F -->|allowed| G[6. Recovery Execution]
    G --> H[7. Verification]
    H -->|failed| S5[/Verification Failed/]
    H -->|passed| S6[/Completed/]
    P -->|approved| G
```

## Stage 1: Detection

**Question:** *Is this revenue at risk and worth pursuing now?*

### Logic

```typescript
function detect(transaction): DetectionResult {
  // Already succeeded? Skip entirely
  if (transaction.status === 'succeeded') {
    return { decision: 'skipped', reason: 'already_succeeded' }
  }

  // Non-retryable failure? Block
  if (!isRetryable(transaction.processor_response_code)) {
    return { decision: 'blocked', reason: 'non_retryable_failure' }
  }

  // Retry cap exceeded? Block
  if (transaction.retry_count >= MAX_RETRIES) {
    return { decision: 'blocked', reason: 'retry_cap_exceeded' }
  }

  // Otherwise actionable
  return { decision: 'actionable' }
}
```

### Failure Classification

| Processor Code | Classification | Retryable |
|----------------|----------------|-----------|
| `insufficient_funds` | `insufficient_funds` | ✅ |
| `card_expired` | `card_expired` | ✅ |
| `card_declined` | `issuer_decline` | ✅ |
| `timeout` | `timeout` | ✅ |
| `fraud_suspected` | `fraud_suspected` | ❌ |
| `stolen_card` | `stolen_card` | ❌ |
| `expired_card` | `card_expired` | ✅ |
| `invalid_cvc` | `invalid_cvc` | ❌ |
| `processing_error` | `processing_error` | ✅ |

### Output

```json
{
  "decision": "actionable",
  "retryable": true,
  "retryCount": 0,
  "maxRetries": 3
}
```

## Stage 2: Prioritization

**Question:** *How much is at stake, and how urgently?*

### Risk Score (0-100)

```typescript
function calculateRisk(transaction): number {
  const amountScore = Math.min(100, (transaction.amount / 1000) * 20)  // $1000 = 20pts
  const urgencyScore = calculateUrgency(transaction.createdAt)          // Recent = higher
  const retryPenalty = transaction.retryCount * 10                      // Each retry -10
  return Math.max(0, Math.min(100, amountScore + urgencyScore - retryPenalty))
}
```

### Recoverability Score (0-100)

```typescript
function calculateRecoverability(transaction): number {
  const base = RETRYABLE_BASE_SCORES[transaction.failureReason] || 50
  const evidence = hasSupportingEvidence(transaction) ? 15 : 0
  const history = hasSuccessfulHistory(transaction.merchantId) ? 10 : 0
  return Math.max(0, Math.min(100, base + evidence + history))
}
```

### Base Scores by Failure Reason

| Failure Reason | Base Recoverability |
|----------------|---------------------|
| `insufficient_funds` | 70 |
| `card_expired` | 85 |
| `issuer_decline` | 60 |
| `timeout` | 80 |
| `processing_error` | 75 |
| `invalid_cvc` | 30 |
| `fraud_suspected` | 10 |
| `stolen_card` | 0 |

### Output

```json
{
  "risk": 45,
  "recoverability": 85,
  "factors": {
    "amount": 15,
    "urgency": 30,
    "retryPenalty": 0,
    "baseRecoverability": 85,
    "evidenceBonus": 0,
    "historyBonus": 0
  }
}
```

## Stage 3: Diagnosis

**Question:** *Why did it fail, and is it recoverable?*

### With LLM (when `AI_API_KEY` configured)

The LLM receives:
- Transaction details
- Processor response
- Customer history (if available)
- Previous retry outcomes

**Prompt structure:**
```
Analyze this failed payment. Return:
- failure_reason: specific classification
- recoverable: boolean
- confidence: 0-100
- evidence: string[] (citations from input)
- reasoning: string (explanation)
```

**Schema validation:** Output must match Zod schema or fallback is used.

### Fallback (Rule-Based)

```typescript
function diagnoseFallback(transaction): DiagnosisResult {
  const reason = classifyFailureReason(transaction.processor_response_code)
  const recoverable = RETRYABLE_REASONS.includes(reason)
  return {
    failure_reason: reason,
    recoverable,
    confidence: recoverable ? 85 : 95,
    evidence: [transaction.processor_response_code],
    reasoning: `Classified as ${reason} based on processor code`
  }
}
```

### Output

```json
{
  "failure_reason": "card_expired",
  "recoverable": true,
  "confidence": 92,
  "evidence": ["processor_response_code=card_expired", "retry_count=0"],
  "reasoning": "Card expired failures are highly recoverable via payment method switch"
}
```

## Stage 4: Strategy

**Question:** *What should we try?*

### Candidate Actions (Policy-Narrowed)

| Failure Reason | Allowed Candidates |
|----------------|-------------------|
| `insufficient_funds` | `retry`, `manual_followup`, `payment_link` |
| `card_expired` | `switch_payment_method`, `payment_link` |
| `issuer_decline` | `retry`, `payment_link`, `manual_review` |
| `timeout` | `retry` |
| `processing_error` | `retry`, `payment_link` |

### With LLM

LLM chooses **only from the allowed candidates** for that failure reason.

**Prompt:**
```
Given this diagnosis and allowed actions: [switch_payment_method, payment_link]
Choose ONE action and explain why.
Return: { action, reasoning, confidence }
```

### Fallback

```typescript
function strategyFallback(diagnosis, candidates): StrategyResult {
  // Priority order per failure reason
  const priority = STRATEGY_PRIORITY[diagnosis.failure_reason] || candidates
  return {
    action: priority[0],
    reasoning: `Default priority for ${diagnosis.failure_reason}`,
    confidence: 80
  }
}
```

### Policy Gates

After strategy selection, policy evaluates:

| Gate | Check | Block If |
|------|-------|----------|
| `manual_review` | Strategy is `manual_review` | Always |
| `approval_required` | Strategy in `APPROVAL_REQUIRED` | No prior approval |
| `retry_cap` | Action is `retry` | Retry count ≥ max |
| `non_retryable` | Action is `retry` | Failure is non-retryable |

### Output

```json
{
  "action": "switch_payment_method",
  "reasoning": "Customer has paid with alternative method before; high recoverability",
  "confidence": 90,
  "policy": { "allowed": true, "requiresApproval": false }
}
```

## Stage 5: Recovery Execution

**Question:** *Should it run, and with what result?*

### Simulation (Default)

```typescript
function simulateRecovery(action, transaction, seed): RecoveryResult {
  const rng = seededRandom(seed)
  const successProb = SIMULATION_PROBABILITIES[action][transaction.failure_reason]
  const success = rng() < successProb
  return {
    success,
    provider: 'simulator',
    simulated: true,
    seed,
    providerResponse: success ? 'approved' : 'declined'
  }
}
```

### Simulation Probabilities

| Action \ Failure | insufficient_funds | card_expired | issuer_decline | timeout |
|------------------|-------------------|--------------|----------------|---------|
| `retry` | 0.35 | 0.10 | 0.25 | 0.70 |
| `switch_payment_method` | 0.15 | 0.85 | 0.40 | 0.10 |
| `payment_link` | 0.60 | 0.75 | 0.50 | 0.20 |
| `manual_followup` | 0.45 | 0.30 | 0.35 | 0.15 |

### Live Execution (with `--live`)

```bash
# Requires credentials
export RAZORPAY_KEY_ID=... RAZORPAY_KEY_SECRET=...
recoverai recover --transaction txn_00007 --live --email customer@example.com
```

| Action | Provider | Requirements |
|--------|----------|--------------|
| `payment_link` | Razorpay | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` |
| `manual_followup` (email) | SMTP | All `SMTP_*` vars |
| `retry` | — | **Always blocked** (needs saved token) |

### Output

```json
{
  "executionId": "exec_abc123",
  "action": "payment_link",
  "status": "pending",
  "provider": "razorpay",
  "simulated": false,
  "providerReference": "plink_xyz789",
  "createdAt": "2024-01-15T10:30:00Z"
}
```

## Stage 6: Verification

**Question:** *Is the result internally consistent?*

### Checks

```typescript
function verify(result, transaction): VerificationResult {
  const checks = [
    checkProviderConfirmed(result),           // Provider says paid?
    checkAmountMatches(result, transaction),  // Amount correct?
    checkIdempotency(result),                 // No duplicate execution?
    checkPolicyConsistent(result),            // Policy still allows?
  ]
  return {
    passed: checks.every(c => c.passed),
    checks: checks.map(c => ({ name: c.name, passed: c.passed, detail: c.detail }))
  }
}
```

### Simulation Verification

For simulated runs, verification checks:
- `provider_confirmed === false` (simulator doesn't confirm real payment)
- `simulated === true`
- Amount and transaction ID consistency

### Live Verification

For live runs, verification waits for provider confirmation:
```bash
recoverai check <executionId>  # Polls provider for payment status
```

### Output

```json
{
  "passed": true,
  "checks": [
    { "name": "provider_confirmed", "passed": false, "detail": "simulated run" },
    { "name": "amount_matches", "passed": true, "detail": "149.99 == 149.99" },
    { "name": "idempotency", "passed": true, "detail": "no duplicate exec" },
    { "name": "policy_consistent", "passed": true, "detail": "policy unchanged" }
  ]
}
```

## Decision Framework: Five Cases

The bundled `data/demo/scenarios.json` demonstrates all outcomes:

| # | Scenario | Detection | Diagnosis | Strategy | Execution | Verification |
|---|----------|-----------|-----------|----------|-----------|--------------|
| 1 | Issuer decline, alt payment history | actionable | issuer_decline, recoverable | switch_payment_method | simulated: success | passed |
| 2 | Already succeeded | skipped | — | — | — | — |
| 3 | 3 failed attempts | blocked (cap) | — | — | — | — |
| 4 | Ambiguous processor error | actionable | unknown, low confidence | manual_review | blocked (policy) | — |
| 5 | Insufficient funds, high value | actionable | insufficient_funds, recoverable | manual_followup | pending (approval) | — |

Run them:
```bash
npx recoverai pipeline run --file data/demo/scenarios.json
```

## Key Invariants

1. **Model never picks actions** — only chooses from policy-narrowed candidates
2. **Model never sets amounts** — amounts come from transaction data
3. **Model never decides approval** — approval rules are fixed mappings
4. **Invalid LLM output → fallback** — schema validation rejects hallucinations
5. **Verification is independent** — never trusts executor's self-report
6. **Simulation is deterministic** — same seed = same result
7. **Live requires explicit opt-in** — `--live` flag, never automatic