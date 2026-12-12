# RecoverAI

[![CI](https://github.com/koustavx08/recoverai/actions/workflows/ci.yml/badge.svg)](https://github.com/koustavx08/recoverai/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![npm](https://img.shields.io/npm/v/recoverai)](https://www.npmjs.com/package/recoverai)
![Node](https://img.shields.io/badge/node-%E2%89%A522.13-339933)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6)

**AI-assisted revenue recovery for merchants.** RecoverAI takes failed and abandoned payments, works out which ones are worth chasing and why they failed, picks a bounded recovery action, executes it (simulated by default, real on request), and verifies the result — with every decision explained and every step written to a tamper-evident audit log.

It ships as a CLI (`npx recoverai`) and a Next.js merchant dashboard on top of a TypeScript monorepo.

**Live demo:** [recoverai-demo.vercel.app](https://recoverai-demo.vercel.app) — sign in as `aurora@recoverai.dev` / `recoverai-demo`. It runs on sample data, with simulated recovery only and no AI key; its database resets whenever Vercel starts a new server instance.

---

## Why

A failed payment isn't automatically lost revenue: many declines, timeouts and abandoned checkouts are recoverable with a retry, a payment link or a well-timed nudge. But retrying everything blindly is harmful — it burns gateway calls on failures that can't succeed (an expired card doesn't fix itself), trips issuers' fraud and velocity controls, and annoys customers who already said no.

RecoverAI sits between "a payment failed" and "someone should try to recover it". It is built to **know when to act — and when not to**.

## How it works

Every transaction goes through a six-stage pipeline. Two stages use an LLM (Anthropic Claude) when one is configured and fall back to fixed rules when it isn't; everything that decides whether something happens is deterministic.

| Stage | What it decides | How |
| --- | --- | --- |
| **Detection** | Is this revenue at risk, and worth pursuing now? | Rules: status, retryability, retry cap |
| **Prioritization** | How much is at stake, and how urgently? | Rules: risk and recoverability scores, explained factor by factor |
| **Diagnosis** | Why did it fail, and is it recoverable? | LLM, grounded in cited evidence, with a rule-based fallback |
| **Strategy** | What should we try? | LLM chooses only from a candidate set that policy has already narrowed |
| **Recovery** | Should it run, and with what result? | Policy gate, then a seeded simulation or a real provider call |
| **Verification** | Is the result internally consistent? | Independent rule checks; never trusts the executor's own report |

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

The model never picks an action, never sets an amount and never decides whether human approval is needed — those come from fixed mappings and policy. An LLM response that cites evidence it wasn't given, or picks a strategy outside its allowed set, is rejected and the rule-based fallback is used instead.

### The decision framework, in five cases

`data/demo/scenarios.json` walks through the outcomes that matter, all produced by the real pipeline (also shown, narrated, on the dashboard's `/demo` page):

| Case | Outcome |
| --- | --- |
| Issuer decline, customer has paid by another method before | `switch_payment_method` → executed → verified |
| Transaction already succeeded | Detection stops it; nothing else runs |
| Three failed attempts already | Blocked before diagnosis — retrying again would hurt |
| Ambiguous processor error | Escalated to `manual_review`; a person has to look |
| Insufficient funds on a high-value order | `manual_followup` chosen but needs approval → `pending` |

## Features

- **Deterministic risk intelligence** — ingests JSON or CSV, classifies failure reasons and scores risk and recoverability with documented formulas ([`docs/risk-scoring.md`](./docs/risk-scoring.md)).
- **Grounded AI agents** — structured, schema-validated LLM output with evidence citations and a rule-based fallback; works with no API key at all.
- **Simulation by default** — seeded and reproducible: the same transaction, strategy and seed always give the same result. Scales to a 10,000-transaction batch in about seven seconds.
- **Live recovery on request** — real Razorpay payment links or SMTP emails, behind the same policy gate plus a human-approval step.
- **Recovered revenue only when the provider confirms it** — a sent link is `pending` until Razorpay reports the customer paid.
- **Tamper-evident audit log** — every event is hash-chained; `recoverai audit verify` detects edited, deleted or inserted events.
- **Merchant dashboard** — authenticated, isolated per merchant, with a strict nonce-based Content Security Policy.

## Quick start

### Just the CLI

```bash
npx recoverai init       # creates ~/.recoverai/recoverai.db
npx recoverai analyze    # runs against a bundled sample dataset
```

Requires Node.js 22.13+. See the [npm package README](./packages/cli/README.md).

### The whole project

Requires Node.js 22.13+ and [pnpm](https://pnpm.io). No external database, API key or payment account is needed — SQLite and the simulator are the defaults.

```bash
git clone https://github.com/koustavx08/recoverai.git
cd recoverai
pnpm install
echo 'DATABASE_URL="file:./dev.db"' > packages/database/.env   # for the Prisma CLI
pnpm db:generate && pnpm db:migrate:deploy   # creates packages/database/prisma/dev.db (the dashboard's database)
pnpm build
```

Try the CLI against the bundled sample data:

```bash
pnpm recoverai analyze                                   # risk analysis of the sample dataset
pnpm recoverai pipeline run --transaction txn_00002      # full pipeline for one transaction
pnpm recoverai pipeline run --file data/demo/scenarios.json   # the five demo cases
pnpm recoverai report                                    # portfolio report
```

Run the dashboard:

```bash
echo "AUTH_SECRET=$(openssl rand -base64 33)" > apps/web/.env.local   # or: cd apps/web && npx auth secret
pnpm dev:web    # http://localhost:3000
```

Sign in as `aurora@recoverai.dev` or `northwind@recoverai.dev` with the password `recoverai-demo` — each sees only its own merchant's data. (These demo logins exist only in development, or in production when `DEMO_USER_PASSWORD` is set.)

To use an LLM for diagnosis and strategy, set `AI_API_KEY` and `AI_MODEL` (see [Configuration](#configuration)).

## CLI

| Command | What it does |
| --- | --- |
| `recoverai init` | Create `.env` from `.env.example` (never overwrites without `--force`) |
| `recoverai ingest --file <path>` | Load transactions (JSON or CSV) into the store |
| `recoverai analyze` | Deterministic risk analysis and ranked recovery candidates |
| `recoverai agent --stage <stage> --transaction <id>` | Run one pipeline stage on its own |
| `recoverai pipeline run [--transaction <id>] [--file <path>]` | Full pipeline for one transaction, or a whole file (always simulated) |
| `recoverai recover --transaction <id> [--live] [--email <addr>]` | Recovery for one transaction — simulated, or live with `--live` |
| `recoverai approve <executionId>` | Approve and run a pending, approval-gated action |
| `recoverai check <executionId>` | Ask the provider whether a live action has been paid |
| `recoverai report` | Portfolio report: simulated metrics plus provider-confirmed live recoveries |
| `recoverai simulate` | Exercise the payment simulator on synthetic charges |
| `recoverai user add` / `user reset-password` | Create dashboard logins / reset passwords (printed once) |
| `recoverai audit verify` | Recompute the audit log's hash chain |

`analyze`, `agent`, `pipeline`, `recover`, `approve` and `simulate` take `--json`; `report` takes `--format json`. `--seed` makes simulations reproducible. `pnpm dev:cli -- <command>` runs the CLI from source without building.

## Live recovery

Live execution is opt-in, per transaction, and only from the CLI — the batch pipeline and the dashboard are always simulated.

```bash
# 1. Request it. Strategies that need approval stop here as "pending".
recoverai recover --transaction txn_00007 --live --email customer@example.com

# 2. A person approves it — the pipeline re-runs, and approval is refused
#    if the recommended strategy has changed since.
recoverai approve <executionId> --approver ops@merchant.example

# 3. Later: has the customer paid? Only a provider-confirmed payment is
#    recorded as recovered revenue.
recoverai check <executionId>
```

| Action | Live provider | Needs |
| --- | --- | --- |
| Payment link | Razorpay Payment Links | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`; `--email` optional (Razorpay emails the link) |
| Email follow-up | SMTP | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`; `--email` required |
| Automatic retry | — | Always blocked when live: it needs a saved payment token, which RecoverAI never stores |

Safety properties:

- The same execution policy applies to live and simulated runs: `manual_review` is never executed, and non-retryable failures and the retry cap block retries.
- Without credentials, `--live` refuses to start; it never falls back to simulation.
- Approvals are recorded in the audit log with the approver's name, and an action can't be approved twice.
- The customer's email is passed to the provider for that one call and is never stored.

## Architecture

```text
apps/web               Next.js 15 dashboard (App Router, Auth.js, Tailwind)
packages/cli           `recoverai` CLI (Commander + Zod)
packages/agents        the six stages, RecoveryPipeline, batch orchestration
packages/analysis      ingestion, failure classification, risk scoring (no AI)
packages/integrations  simulator, Razorpay, SMTP, Twilio and Anthropic providers
packages/database      repositories: in-memory, SQLite via Prisma (dashboard), SQLite via node:sqlite (CLI)
packages/config        environment config, validated with Zod
packages/core          domain types and ports — depends on nothing else
```

The CLI and the dashboard share one SQLite file: the CLI uses Node's built-in `node:sqlite` (so the npm package needs no Prisma engine) and applies the same migrations, recorded the way Prisma records them. Inside the repo that file is `packages/database/prisma/dev.db`; an npm install uses `~/.recoverai/recoverai.db`; `DATABASE_URL=file:…` overrides both.

`packages/core` has no dependency on any framework, database or vendor SDK; every other package depends inward on it. Agents depend on provider *interfaces*, so the simulator and the real Razorpay/SMTP providers are interchangeable.

Deeper reading:

- [`docs/agent-architecture.md`](./docs/agent-architecture.md) — every agent, its inputs, outputs and guardrails
- [`docs/risk-scoring.md`](./docs/risk-scoring.md) — the exact classification and scoring rules
- [`docs/security-model.md`](./docs/security-model.md) — trust boundaries, guarantees and known limitations
- [`docs/e2e-testing.md`](./docs/e2e-testing.md) — end-to-end test coverage

## Configuration

Copy [`.env.example`](./.env.example) to `.env` and set only what you need. The dashboard reads its own `apps/web/.env.local`.

| Variable | When |
| --- | --- |
| `AUTH_SECRET` | Always, for the dashboard |
| `AUTH_TRUST_HOST=true` | `next start` (production mode) |
| `DATABASE_URL` | Required in production; defaults to a local SQLite file |
| `AI_API_KEY`, `AI_MODEL` | Optional: use Claude for diagnosis and strategy (rule-based fallback otherwise) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Live payment links |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Live recovery emails (all five or none) |
| `DEMO_USER_PASSWORD` | Optional: changes the demo password; needed to seed demo logins in production |
| `DEBUG=1` | CLI: print pipeline logs and full stack traces |

Configuration is validated at startup; invalid or missing production settings fail loudly with every problem listed.

## Development

```bash
pnpm typecheck && pnpm lint && pnpm test   # what CI runs, after pnpm build
pnpm test:e2e                              # builds, then drives the real CLI binary
pnpm evaluate:pipeline                     # also: evaluate:diagnosis / :strategy / :recovery
pnpm generate:data -- --count 10000 --seed 42   # larger synthetic dataset
pnpm db:studio                             # browse the SQLite database
pnpm --filter recoverai bundle             # build the publishable CLI into packages/cli/bundle
```

Publishing the CLI: `cd packages/cli && pnpm publish` (the `prepack` step bundles it; `pnpm` rewrites the workspace dev-dependency versions).

The evaluation scripts score each stage against synthetic ground-truth cases in `data/evaluation/`.

## Project status

RecoverAI is an early-stage project. The pipeline, simulation, approval flow, audit chain and dashboard are complete and tested (500+ unit, integration and end-to-end tests). Known gaps:

- **Live providers haven't run against real accounts yet** — the Razorpay and SMTP integrations are tested with mocked network calls. Start with a small, watched run.
- **No measured real-world accuracy yet** — the simulator's success probabilities are estimates until there are confirmed live outcomes to compare them against.
- **Accounts are operator-provisioned** — no self-serve signup, invites, email password reset or roles; approval happens in the CLI, not the dashboard.
- **SMS/WhatsApp** — a Twilio provider exists but no strategy uses it yet.
- **Audit log** — to detect deletion of the newest events, keep the head hash printed by `recoverai audit verify` somewhere outside the database. There's no retention policy.
- **SQLite only** — Postgres needs a datasource change in `packages/database/prisma/schema.prisma`.

## Documentation

Comprehensive documentation is available at [docs-site](https://github.com/koustavx08/recoverai/tree/main/docs-site) (VitePress):

- **Guide:** Getting started, quick starts, pipeline, decision framework, simulation vs live, audit log
- **CLI Reference:** All commands with options, examples, JSON output
- **Dashboard:** Overview, auth, pages, development
- **Architecture:** Monorepo, agents, risk scoring, security, database
- **Guides:** Analyzing payments, live recovery setup, customizing pipeline, evaluations

Run locally:
```bash
cd docs-site && pnpm install && pnpm docs:dev
```

## License

[MIT](./LICENSE)