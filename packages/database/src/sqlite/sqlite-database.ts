import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import type {
  AuditEvent,
  Customer,
  Merchant,
  RecoveryAction,
  RevenueRisk,
  Transaction,
  User,
} from "@recoverai/core";
import type {
  AuditEvent as AuditEventRow,
  Customer as CustomerRow,
  Merchant as MerchantRow,
  PaymentAttempt as PaymentAttemptRow,
  RecoveryAction as RecoveryActionRow,
  RevenueRisk as RevenueRiskRow,
  Transaction as TransactionRow,
  User as UserRow,
} from "@prisma/client";
import type { Database } from "../database.js";
import {
  AUDIT_CHAIN_GENESIS,
  hashAuditEvent,
  verifyAuditChainRows,
  type AuditChainReport,
  type AuditChainRow,
} from "../prisma/audit-chain.js";
import { auditEventFromRow } from "../prisma/audit-event-repository.js";
import { customerFromRow } from "../prisma/customer-repository.js";
import { encodeMetadata, encodeStringArray } from "../prisma/mappers.js";
import { merchantFromRow } from "../prisma/merchant-repository.js";
import { recoveryActionFromRow } from "../prisma/recovery-action-repository.js";
import { revenueRiskFromRow } from "../prisma/revenue-risk-repository.js";
import { transactionFromRow } from "../prisma/transaction-repository.js";
import { userFromRow } from "../prisma/user-repository.js";

/**
 * `Database` over Node's built-in `node:sqlite` — no Prisma engine, no
 * generate step — so the CLI can ship as a single npm package. It uses the
 * exact tables Prisma's migrations create (and records applied migrations
 * in Prisma's own `_prisma_migrations` table), so the CLI and the
 * Prisma-backed dashboard can share one database file. Row mapping reuses
 * the Prisma repositories' mappers.
 */
export interface SqliteDatabase extends Database {
  readonly path: string;
  readonly sqlite: DatabaseSync;
  verifyAuditChain(): AuditChainReport;
  close(): void;
}

export interface SqliteDatabaseOptions {
  /** Database file; parent directories are created. */
  readonly path: string;
  /** Prisma migrations directory (`<name>/migration.sql` per migration). */
  readonly migrationsDir: string;
}

type Row = Record<string, unknown>;

const MIGRATIONS_TABLE = `CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    "id"                    TEXT PRIMARY KEY NOT NULL,
    "checksum"              TEXT NOT NULL,
    "finished_at"           DATETIME,
    "migration_name"        TEXT NOT NULL,
    "logs"                  TEXT,
    "rolled_back_at"        DATETIME,
    "started_at"            DATETIME NOT NULL DEFAULT current_timestamp,
    "applied_steps_count"   INTEGER UNSIGNED NOT NULL DEFAULT 0
)`;

/** Applies every migration not yet recorded, the way `prisma migrate deploy` records them (sha256 checksum of the file). */
export function applyMigrations(
  db: DatabaseSync,
  migrationsDir: string,
): readonly string[] {
  db.exec(MIGRATIONS_TABLE);
  const applied = new Set(
    db
      .prepare(
        `SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`,
      )
      .all()
      .map((row) => String(row.migration_name)),
  );
  const pending = readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !applied.has(entry.name))
    .map((entry) => entry.name)
    .sort();

  for (const name of pending) {
    const script = readFileSync(join(migrationsDir, name, "migration.sql"));
    const startedAt = Date.now();
    db.exec(script.toString("utf8"));
    db.prepare(
      `INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, started_at, applied_steps_count) VALUES (?, ?, ?, ?, ?, 1)`,
    ).run(
      randomUUID(),
      createHash("sha256").update(script).digest("hex"),
      Date.now(),
      name,
      startedAt,
    );
  }
  return pending;
}

export function createSqliteDatabase(options: SqliteDatabaseOptions): SqliteDatabase {
  mkdirSync(dirname(options.path), { recursive: true });
  const db = new DatabaseSync(options.path);
  // Another process (the dashboard, another CLI run) may hold the write lock briefly.
  db.exec("PRAGMA busy_timeout = 5000");
  // WAL lets readers and one writer proceed together (the CLI, the dashboard
  // and parallel test workers share one file); it persists on the file.
  db.exec("PRAGMA journal_mode = WAL");
  applyMigrations(db, options.migrationsDir);

  const one = (sql: string, ...params: SQLInputValue[]) =>
    db.prepare(sql).get(...params) as Row | undefined;
  const all = (sql: string, ...params: SQLInputValue[]) =>
    db.prepare(sql).all(...params) as Row[];

  /** BEGIN IMMEDIATE takes the write lock up front, so read-then-write can't interleave with another writer. */
  function inTransaction<T>(fn: () => T): T {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  function upsert(table: string, key: string, row: Record<string, SQLInputValue>): void {
    const columns = Object.keys(row);
    const updates = columns
      .filter((c) => c !== key)
      .map((c) => `"${c}" = excluded."${c}"`);
    db.prepare(
      `INSERT INTO "${table}" (${columns.map((c) => `"${c}"`).join(", ")}) VALUES (${columns.map(() => "?").join(", ")}) ` +
        `ON CONFLICT("${key}") DO UPDATE SET ${updates.join(", ")}`,
    ).run(...columns.map((c) => row[c] as SQLInputValue));
  }

  function loadTransactions(where: string, ...params: SQLInputValue[]): Transaction[] {
    return all(`SELECT * FROM "Transaction" ${where}`, ...params).map((row) =>
      transactionFromRow({
        ...(row as unknown as TransactionRow),
        attempts: all(
          `SELECT * FROM "PaymentAttempt" WHERE transactionId = ?`,
          row.id as string,
        ) as unknown as PaymentAttemptRow[],
      }),
    );
  }

  return {
    path: options.path,
    sqlite: db,
    close: () => db.close(),

    verifyAuditChain() {
      const rows = all(
        `SELECT * FROM "AuditEvent" WHERE seq IS NOT NULL ORDER BY seq ASC`,
      ) as unknown as AuditChainRow[];
      const legacy = Number(
        one(`SELECT COUNT(*) AS n FROM "AuditEvent" WHERE seq IS NULL`)?.n ?? 0,
      );
      return verifyAuditChainRows(rows, legacy);
    },

    transactions: {
      async findById(id) {
        return loadTransactions("WHERE id = ?", id)[0] ?? null;
      },
      async findByMerchant(merchantId) {
        return loadTransactions("WHERE merchantId = ?", merchantId);
      },
      async findAll() {
        return loadTransactions("");
      },
      async save(transaction: Transaction) {
        inTransaction(() => {
          upsert("Transaction", "id", {
            id: transaction.id,
            merchantId: transaction.merchantId,
            customerId: transaction.customerId,
            amount: transaction.amount.amount,
            currency: transaction.amount.currency,
            status: transaction.status,
            paymentMethod: transaction.paymentMethod,
            createdAt: transaction.createdAt,
            updatedAt: transaction.updatedAt,
            metadata: encodeMetadata(transaction.metadata),
          });
          db.prepare(`DELETE FROM "PaymentAttempt" WHERE transactionId = ?`).run(
            transaction.id,
          );
          transaction.attempts.forEach((attempt, sequence) =>
            upsert("PaymentAttempt", "id", {
              id: attempt.id,
              transactionId: transaction.id,
              sequence,
              status: attempt.status,
              paymentMethod: attempt.paymentMethod,
              failureReasonCode: attempt.failureReasonCode ?? null,
              providerErrorMessage: attempt.providerErrorMessage ?? null,
              attemptedAt: attempt.attemptedAt,
            }),
          );
        });
      },
    },

    customers: {
      async findById(id) {
        const row = one(`SELECT * FROM "Customer" WHERE id = ?`, id);
        return row ? customerFromRow(row as unknown as CustomerRow) : null;
      },
      async save(customer: Customer) {
        upsert("Customer", "id", {
          id: customer.id,
          merchantId: customer.merchantId,
          email: customer.email ?? null,
          phone: customer.phone ?? null,
          name: customer.name ?? null,
          createdAt: customer.createdAt,
          metadata: encodeMetadata(customer.metadata),
        });
      },
    },

    merchants: {
      async findById(id) {
        const row = one(`SELECT * FROM "Merchant" WHERE id = ?`, id);
        return row ? merchantFromRow(row as unknown as MerchantRow) : null;
      },
      async save(merchant: Merchant) {
        upsert("Merchant", "id", {
          id: merchant.id,
          name: merchant.name,
          email: merchant.email,
          websiteUrl: merchant.websiteUrl ?? null,
          defaultCurrency: merchant.defaultCurrency,
          createdAt: merchant.createdAt,
          metadata: encodeMetadata(merchant.metadata),
        });
      },
    },

    revenueRisks: {
      async findByTransaction(transactionId) {
        const row = one(
          `SELECT * FROM "RevenueRisk" WHERE transactionId = ?`,
          transactionId,
        );
        // SQLite stores booleans as 0/1.
        return row
          ? revenueRiskFromRow({
              ...(row as unknown as RevenueRiskRow),
              failureReasonRecoverable: Boolean(row.failureReasonRecoverable),
            })
          : null;
      },
      async save(risk: RevenueRisk) {
        upsert("RevenueRisk", "transactionId", {
          transactionId: risk.transactionId,
          riskScore: risk.riskScore,
          recoverabilityScore: risk.recoverabilityScore,
          expectedRecoveryAmount: risk.expectedRecoveryAmount.amount,
          expectedRecoveryCurrency: risk.expectedRecoveryAmount.currency,
          failureReasonCode: risk.failureReason.code,
          failureReasonDescription: risk.failureReason.description,
          failureReasonRecoverable: risk.failureReason.recoverable ? 1 : 0,
          failureReasonSeverity: risk.failureReason.severity,
          failureReasonConfidence: risk.failureReason.confidence,
          failureReasonEvidence: encodeStringArray(risk.failureReason.evidence),
          priority: risk.priority,
          recommendedStrategy: risk.recommendedStrategy,
          explanation: risk.explanation,
          assessedAt: risk.assessedAt,
        });
      },
    },

    recoveryActions: {
      async findById(id) {
        const row = one(`SELECT * FROM "RecoveryAction" WHERE id = ?`, id);
        return row ? recoveryActionFromRow(row as unknown as RecoveryActionRow) : null;
      },
      async findByTransaction(transactionId) {
        return all(
          `SELECT * FROM "RecoveryAction" WHERE transactionId = ?`,
          transactionId,
        ).map((row) => recoveryActionFromRow(row as unknown as RecoveryActionRow));
      },
      async save(action: RecoveryAction) {
        upsert("RecoveryAction", "id", {
          id: action.id,
          transactionId: action.transactionId,
          type: action.type,
          strategy: action.strategy,
          status: action.status,
          scheduledAt: action.scheduledAt ?? null,
          executedAt: action.executedAt ?? null,
          metadata: encodeMetadata(action.metadata),
        });
      },
    },

    auditEvents: {
      async findByMerchant(merchantId) {
        return all(
          `SELECT * FROM "AuditEvent" WHERE merchantId = ? ORDER BY occurredAt ASC`,
          merchantId,
        ).map((row) => auditEventFromRow(row as unknown as AuditEventRow));
      },
      async append(event: AuditEvent) {
        const content = {
          id: event.id,
          type: event.type,
          merchantId: event.merchantId,
          transactionId: event.transactionId ?? null,
          actorType: event.actorType,
          actorId: event.actorId,
          summary: event.summary,
          data: encodeMetadata(event.data),
          occurredAt: event.occurredAt,
        };
        inTransaction(() => {
          const head = one(
            `SELECT seq, hash FROM "AuditEvent" WHERE seq IS NOT NULL ORDER BY seq DESC LIMIT 1`,
          );
          const seq = Number(head?.seq ?? 0) + 1;
          const prevHash = (head?.hash as string | undefined) ?? AUDIT_CHAIN_GENESIS;
          upsert("AuditEvent", "id", {
            ...content,
            seq,
            prevHash,
            hash: hashAuditEvent(content, seq, prevHash),
          });
        });
      },
    },

    users: {
      async findById(id) {
        const row = one(`SELECT * FROM "User" WHERE id = ?`, id);
        return row ? userFromRow(row as unknown as UserRow) : null;
      },
      async findByEmail(email) {
        const row = one(`SELECT * FROM "User" WHERE email = ?`, email);
        return row ? userFromRow(row as unknown as UserRow) : null;
      },
      async save(user: User) {
        upsert("User", "id", {
          id: user.id,
          email: user.email,
          passwordHash: user.passwordHash,
          merchantId: user.merchantId,
          createdAt: user.createdAt,
          failedLoginAttempts: user.failedLoginAttempts,
          lockedUntil: user.lockedUntil,
        });
      },
    },
  };
}
