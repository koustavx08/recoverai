---
title: Monorepo Structure
description: Packages, dependencies and build order
---

# Monorepo Structure

RecoverAI is a pnpm workspace. Everything under `apps/` and `packages/` is a workspace package.

```text
recoverai/
├── apps/
│   └── web/                 @recoverai/web: Next.js dashboard
├── packages/
│   ├── core/                @recoverai/core: domain types and ports
│   ├── config/              @recoverai/config: environment config (Zod)
│   ├── database/            @recoverai/database: repositories and migrations
│   ├── analysis/            @recoverai/analysis: ingestion, classification, risk scoring
│   ├── integrations/        @recoverai/integrations: providers (AI, payments, email, SMS)
│   ├── agents/              @recoverai/agents: the six stages and orchestration
│   └── cli/                 recoverai: the published CLI
├── data/
│   ├── samples/             bundled sample transactions
│   ├── demo/                the five decision-framework scenarios
│   └── evaluation/          ground-truth cases for the evaluation scripts
├── scripts/                 evaluations and data generation (run with tsx)
├── docs-site/               this documentation (VitePress)
└── tests/                   repository-level tests (CLI end to end, sample data)
```

## Packages

| Package | Responsibility | Depends on |
| --- | --- | --- |
| `@recoverai/core` | Domain models (`Transaction`, `Money`, `AuditEvent`, …) and repository/provider ports | nothing |
| `@recoverai/config` | Loads and validates environment variables | `zod` |
| `@recoverai/database` | In-memory and SQLite repositories, Prisma schema and migrations, the audit hash chain | `core` |
| `@recoverai/analysis` | Parses JSON/CSV, normalizes and validates records, classifies failures, scores risk | `core`, `database` |
| `@recoverai/integrations` | Anthropic, Razorpay, SMTP and Twilio providers, plus the simulators | `core` |
| `@recoverai/agents` | The six agents, `RecoveryPipeline`, `BatchRecoveryPipeline`, policies | `core`, `integrations` |
| `recoverai` (CLI) | Commander commands over service functions | all of the above |
| `@recoverai/web` | Dashboard: App Router pages, Auth.js login | all of the above |

## Dependency rules

- **`core` depends on nothing.** No framework, database or vendor SDK. Every other package depends inward on it.
- **`agents` never imports `analysis`.** The CLI and dashboard run the analysis first and pass its results to the pipeline as flat DTOs (`PipelineTransactionFacts`), so the agents stay decoupled from the scoring code. See [Agent Architecture](/architecture/agents#relationship-to-recoverai-analysis).
- **Agents depend on provider interfaces** (`AIModelProvider`, `RecoveryActionProvider`), never on the Anthropic SDK or a payment SDK directly.

## How packages build

Each library package compiles with `tsc` to `dist/`, and other packages import its built `dist/*.d.ts`. There are no TypeScript project references, so packages must be built before they are typechecked:

```bash
pnpm build       # every package, in dependency order
pnpm typecheck   # after build
```

The web app consumes `core`, `database` and `analysis` through Next.js `transpilePackages`.

## The published CLI

`packages/cli` is the only package published to npm. Its workspace dependencies are dev dependencies: `pnpm --filter recoverai bundle` uses esbuild to bundle them into a single `bundle/recoverai.js`, and copies in the sample data and database migrations. Only the packages in its `dependencies` (`@anthropic-ai/sdk`, `bcryptjs`, `commander`, `nodemailer`, `zod`) are installed from npm at runtime. The `prepack` script runs the bundle step automatically on publish.
