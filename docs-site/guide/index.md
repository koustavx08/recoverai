---
layout: home

hero:
  name: RecoverAI
  text: AI-assisted revenue recovery
  tagline: Turn failed and abandoned payments into recovered revenue. CLI (npx recoverai) and merchant dashboard.
  actions:
    - theme: brand
      text: Get Started
      link: /guide/getting-started
    - theme: alt
      text: Try the CLI
      link: /guide/quick-start-cli
    - theme: alt
      text: View on GitHub
      link: https://github.com/koustavx08/recoverai

  image:
    src: /logo.svg
    alt: RecoverAI

features:
  - title: Deterministic Risk Intelligence
    details: Ingests JSON or CSV, classifies failure reasons, and scores risk and recoverability with documented formulas. No AI required for core analysis.
    icon: 🎯
  - title: Grounded AI Agents
    details: Structured, schema-validated LLM output with evidence citations and a rule-based fallback. Works with or without an API key.
    icon: 🤖
  - title: Simulation by Default
    details: Seeded and reproducible — the same transaction, strategy, and seed always give the same result. Scales to 10,000 transactions in ~7 seconds.
    icon: ⚡
  - title: Live Recovery on Request
    details: Real Razorpay payment links or SMTP emails, behind the same policy gate plus human approval. Nothing counts as recovered until the provider confirms.
    icon: 🔗
  - title: Tamper-Evident Audit Log
    details: Every event is hash-chained. `recoverai audit verify` detects edited, deleted, or inserted events.
    icon: 🔐
  - title: Merchant Dashboard
    details: Authenticated, isolated per merchant, with a strict nonce-based Content Security Policy.
    icon: 📊
---

## Why RecoverAI?

A failed payment isn't automatically lost revenue. Many declines, timeouts, and abandoned checkouts are recoverable with a retry, a payment link, or a well-timed nudge.

But retrying everything blindly is harmful:
- Burns gateway calls on failures that can't succeed (an expired card doesn't fix itself)
- Trips issuers' fraud and velocity controls
- Annoys customers who already said no

**RecoverAI sits between "a payment failed" and "someone should try to recover it" — built to know when to act, and when not to.**

## The Six-Stage Pipeline

Every transaction goes through a six-stage pipeline. Two stages use an LLM (Anthropic Claude) when configured; everything that decides *whether* something happens is deterministic.

```mermaid
flowchart TD
    A[Transaction] --> B{Detection}
    B -->|already succeeded| S1[/skipped/]
    B -->|non-retryable or retry cap hit| S2[/blocked/]
    B -->|actionable| C[Prioritization] --> D[Diagnosis] --> E[Strategy]
    E --> F{Execution policy}
    F -->|manual_review or policy block| S2
    F -->|needs human approval| P[/pending — recoverai approve/]
    F -->|no_action| S1
    F -->|allowed| G[Execute: simulated, or live with --live]
    P -->|approved| G
    G --> H{Verification}
    H -->|failed| S3[/failed/]
    H -->|passed| S4[/completed/]
```

| Stage | What it decides | How |
|-------|----------------|-----|
| **Detection** | Is this revenue at risk, and worth pursuing now? | Rules: status, retryability, retry cap |
| **Prioritization** | How much is at stake, and how urgently? | Rules: risk and recoverability scores, explained factor by factor |
| **Diagnosis** | Why did it fail, and is it recoverable? | LLM, grounded in cited evidence, with rule-based fallback |
| **Strategy** | What should we try? | LLM chooses only from a candidate set that policy has already narrowed |
| **Recovery** | Should it run, and with what result? | Policy gate, then seeded simulation or real provider call |
| **Verification** | Is the result internally consistent? | Independent rule checks; never trusts the executor's own report |

The model **never** picks an action, never sets an amount, and never decides whether human approval is needed — those come from fixed mappings and policy.

## Live Demo

Try it instantly: **[recoverai-demo.vercel.app](https://recoverai-demo.vercel.app)**

Sign in as:
- **Email:** `aurora@recoverai.dev`
- **Password:** `recoverai-demo`

Runs on sample data with simulated recovery only. Database resets on each server instance start.

## Quick Start (CLI)

```bash
# No install needed — runs with npx
npx recoverai init       # creates ~/.recoverai/recoverai.db
npx recoverai analyze    # risk analysis of the bundled sample dataset

# Or install globally
npm install -g recoverai
recoverai analyze
```

## Quick Start (Full Project)

```bash
git clone https://github.com/koustavx08/recoverai.git
cd recoverai
pnpm install

# Set up the dashboard database
echo 'DATABASE_URL="file:./dev.db"' > packages/database/.env
pnpm db:generate && pnpm db:migrate:deploy
pnpm build

# Run the dashboard
echo "AUTH_SECRET=$(openssl rand -base64 33)" > apps/web/.env.local
pnpm dev:web    # http://localhost:3000
```

## npm Package

```bash
npm install recoverai
# or
npx recoverai <command>
```

Published on npm: **[npmjs.com/package/recoverai](https://www.npmjs.com/package/recoverai)**

## License

MIT Licensed — see [LICENSE](https://github.com/koustavx08/recoverai/blob/main/LICENSE) for details.