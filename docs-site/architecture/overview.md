---
title: Architecture Overview
description: How RecoverAI is put together
---

# Architecture Overview

RecoverAI takes a failed or abandoned payment and decides whether, and how, to try to recover it. It is built to know when to act and when not to: retrying everything blindly burns gateway calls on failures that can't succeed, trips issuers' fraud controls, and annoys customers.

## The pipeline

Every transaction goes through six stages. Two of them use an LLM (Anthropic Claude) when one is configured, and fall back to fixed rules when it isn't. Everything that decides whether something actually happens is deterministic.

| Stage | What it decides | How |
| --- | --- | --- |
| **Detection** | Is this revenue at risk, and worth pursuing now? | Rules: status, retryability, retry cap |
| **Prioritization** | How much is at stake, and how urgently? | Rules: risk and recoverability scores, explained factor by factor |
| **Diagnosis** | Why did it fail, and is it recoverable? | LLM, grounded in cited evidence, with a rule-based fallback |
| **Strategy** | What should we try? | LLM chooses only from a candidate set that policy has already narrowed |
| **Recovery** | Should it run, and with what result? | Policy gate, then a seeded simulation or a real provider call |
| **Verification** | Is the result internally consistent? | Independent rule checks; never trusts the executor's own report |

```text
Transaction
  └─ Detection ── already succeeded ───────────────► skipped
       │       └─ non-retryable or retry cap hit ──► blocked
       ▼ actionable
     Prioritization → Diagnosis → Strategy
       ▼
     Execution policy ── manual_review or policy block ► blocked
       │              ├─ needs human approval ────────► pending (recoverai approve)
       │              └─ no_action ───────────────────► skipped
       ▼ allowed
     Execute (simulated, or live with --live)
       ▼
     Verification ── failed ─► failed
                  └─ passed ─► completed
```

The model never picks an action, never sets an amount, and never decides whether human approval is needed. Those come from fixed mappings and policy. An LLM response that cites evidence it wasn't given, or picks a strategy outside its allowed set, is rejected and the rule-based fallback is used instead.

## Packages

```text
apps/web               Next.js 15 dashboard (App Router, Auth.js, Tailwind)
packages/cli           `recoverai` CLI (Commander + Zod)
packages/agents        the six stages, RecoveryPipeline, batch orchestration
packages/analysis      ingestion, failure classification, risk scoring (no AI)
packages/integrations  simulator, Razorpay, SMTP, Twilio and Anthropic providers
packages/database      repositories: in-memory, SQLite via Prisma, SQLite via node:sqlite
packages/config        environment config, validated with Zod
packages/core          domain types and ports; depends on nothing else
```

`packages/core` has no dependency on any framework, database or vendor SDK, and every other package depends inward on it. Agents depend on provider *interfaces*, so the simulator and the real Razorpay and SMTP providers are interchangeable. See [Monorepo Structure](/architecture/monorepo) for the full dependency graph.

## Storage

The CLI and the dashboard share one SQLite database. Both open it with Node's built-in `node:sqlite`, so neither needs a Prisma engine at runtime, and both apply the same migrations. Prisma is used for schema management and migrations. See [Database Schema](/architecture/database).

## Simulated by default

Every recovery is simulated unless an operator explicitly runs a live command (`recoverai recover --live`). A simulated success is never recorded as recovered revenue: only a payment the provider confirms, via `recoverai check`, counts. See [Simulation vs Live](/guide/simulation-vs-live).

## Further reading

- [Agent Architecture](/architecture/agents): every agent, its inputs, outputs and guardrails
- [Risk Scoring](/architecture/risk-scoring): the exact classification and scoring rules
- [Security Model](/architecture/security): trust boundaries, guarantees and known limitations
