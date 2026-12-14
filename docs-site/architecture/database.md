---
title: Database Schema
description: Tables, storage conventions and the audit hash chain
---

# Database Schema

RecoverAI stores everything in one SQLite database, defined in `packages/database/prisma/schema.prisma`.

## Where the database lives

| Context | Path |
| --- | --- |
| `DATABASE_URL=file:…` set | That file (it must be a `file:` URL) |
| Inside the repository | `packages/database/prisma/dev.db` |
| CLI installed from npm | `~/.recoverai/recoverai.db` |

The CLI and the dashboard can share the same file. Both open it with Node's built-in `node:sqlite` (`packages/database/src/sqlite/`), so neither needs a Prisma engine at runtime. The database runs in WAL mode with a 5-second busy timeout, so a reader and one writer can work at the same time.

## Migrations

Migrations live in `packages/database/prisma/migrations/` and are created with Prisma:

```bash
pnpm db:migrate          # create a migration from schema changes (development)
pnpm db:migrate:deploy   # apply pending migrations
pnpm db:studio           # browse the data
```

The `node:sqlite` implementation applies the same migration files on startup and records them in Prisma's own `_prisma_migrations` table, so a database migrated by the CLI and one migrated by Prisma are interchangeable.

## Storage conventions

- **Enums and metadata are strings.** SQLite has no enum or JSON type in Prisma, so every domain enum (transaction status, strategy type, …) and every metadata object is stored as a `String` column and converted at the repository boundary (`src/prisma/mappers.ts`).
- **Money is two columns:** an integer `amount` in the smallest currency unit (paise for INR) and a `currency` code.
- **Timestamps are ISO 8601 strings.**
- **No foreign keys between business tables.** Merchant and customer records aren't persisted in normal use, so foreign keys on `merchantId` or `customerId` would fail. The only relation is `PaymentAttempt` → `Transaction`, which cascades on delete.

## Tables

| Table | Holds |
| --- | --- |
| `Transaction` | A payment: merchant, customer, amount, status, payment method |
| `PaymentAttempt` | Each attempt on a transaction, in order, with its failure code and provider message |
| `RevenueRisk` | The analysis result for a transaction: risk and recoverability scores, failure reason, priority, recommended strategy |
| `RecoveryAction` | A recovery action: type, strategy, status, when it was scheduled and executed |
| `AuditEvent` | The append-only audit log, hash-chained (see below) |
| `User` | Dashboard logins: email, bcrypt password hash, merchant, lockout state |
| `Merchant`, `Customer` | Defined in the schema but not written in normal use |

### Transaction

| Column | Type | Notes |
| --- | --- | --- |
| `id` | String | Primary key |
| `merchantId` | String | Indexed |
| `customerId` | String | |
| `amount` | Int | Smallest currency unit |
| `currency` | String | e.g. `INR` |
| `status` | String | `succeeded`, `failed`, `pending`, `refunded`, `abandoned` |
| `paymentMethod` | String | `card`, `upi`, `netbanking`, … |
| `createdAt`, `updatedAt` | String | ISO 8601 |
| `metadata` | String? | JSON |

### PaymentAttempt

| Column | Type | Notes |
| --- | --- | --- |
| `id` | String | Primary key |
| `transactionId` | String | References `Transaction`, cascade delete |
| `sequence` | Int | Order of the attempt |
| `status` | String | |
| `paymentMethod` | String | |
| `failureReasonCode` | String? | |
| `providerErrorMessage` | String? | |
| `attemptedAt` | String | ISO 8601 |

### RevenueRisk

One row per transaction (`transactionId` is the primary key): `riskScore`, `recoverabilityScore`, `expectedRecoveryAmount` and `expectedRecoveryCurrency`, the failure reason (`failureReasonCode`, `Description`, `Recoverable`, `Severity`, `Confidence`, and `Evidence` as a JSON array), `priority`, `recommendedStrategy`, `explanation` and `assessedAt`. See [Risk Scoring](/architecture/risk-scoring) for how the values are computed.

### RecoveryAction

| Column | Type | Notes |
| --- | --- | --- |
| `id` | String | Primary key |
| `transactionId` | String | Indexed |
| `type` | String | The action kind, e.g. `auto_retry` |
| `strategy` | String | The strategy it implements |
| `status` | String | `pending`, `in_progress`, `succeeded`, `failed`, `skipped`, `cancelled` |
| `scheduledAt`, `executedAt` | String? | ISO 8601 |
| `metadata` | String? | JSON: simulation mode, outcome, provider and provider reference, whether it awaits approval |

### User

| Column | Type | Notes |
| --- | --- | --- |
| `id` | String | Primary key |
| `email` | String | Unique |
| `passwordHash` | String | bcrypt |
| `merchantId` | String | The one merchant this login can see |
| `createdAt` | String | ISO 8601 |
| `failedLoginAttempts` | Int | Reset to 0 on a successful sign-in |
| `lockedUntil` | String? | Sign-in is refused until this time |

Users are created with [`recoverai user`](/cli/commands/user). See [Dashboard Authentication](/dashboard/auth).

### AuditEvent

| Column | Type | Notes |
| --- | --- | --- |
| `id` | String | Primary key |
| `type` | String | e.g. `risk_assessed`, `recovery_action_executed`, `recovery_verified`, `user_signed_in` |
| `merchantId` | String | Indexed |
| `transactionId` | String? | |
| `actorType`, `actorId` | String | Who or what caused the event |
| `summary` | String | |
| `data` | String? | JSON |
| `occurredAt` | String | ISO 8601 |
| `seq` | Int? | Append order, unique |
| `prevHash` | String? | Hash of the previous event |
| `hash` | String? | Hash of this event |

## The audit hash chain

Each audit event stores `hash`, a SHA-256 over the previous event's hash, the event's position (`seq`) and every stored field. The first event chains from the fixed value `genesis`. Editing or deleting an event in the middle breaks every hash after it.

`recoverai audit verify` walks the chain and prints the hash of the newest event. Deleting events from the end of the chain can't be detected from inside the database, so keep a copy of that head hash somewhere else. See [Audit Log](/guide/audit-log).

Events written before the chain existed have a null `seq`, `prevHash` and `hash`.
