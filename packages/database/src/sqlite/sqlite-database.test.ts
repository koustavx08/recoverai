import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { afterAll, describe, expect, it } from "vitest";
import { brand, type AuditEvent, type Transaction } from "@recoverai/core";
import { PrismaTransactionRepository } from "../prisma/transaction-repository.js";
import { verifyAuditChain } from "../prisma/audit-chain-prisma.js";
import { applyMigrations, createSqliteDatabase } from "./sqlite-database.js";

const MIGRATIONS = fileURLToPath(new URL("../../prisma/migrations/", import.meta.url));
const dir = mkdtempSync(path.join(tmpdir(), "recoverai-sqlite-"));
const file = path.join(dir, "nested", "recoverai.db");
const db = createSqliteDatabase({ path: file, migrationsDir: MIGRATIONS });
const prisma = new PrismaClient({ datasourceUrl: `file:${file.replaceAll("\\", "/")}` });

afterAll(async () => {
  await prisma.$disconnect();
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

const iso = (s: string) => brand<string, "ISODateString">(s);

const transaction: Transaction = {
  id: brand("txn_sqlite_1"),
  merchantId: brand("mer_sqlite"),
  customerId: brand("cus_sqlite"),
  amount: { amount: 12_345, currency: "INR" },
  status: "failed",
  paymentMethod: "card",
  attempts: [
    {
      id: brand("att_1"),
      transactionId: brand("txn_sqlite_1"),
      status: "failed",
      paymentMethod: "card",
      failureReasonCode: "issuer_decline",
      attemptedAt: iso("2026-01-01T00:00:00.000Z"),
    },
    {
      id: brand("att_2"),
      transactionId: brand("txn_sqlite_1"),
      status: "failed",
      paymentMethod: "upi",
      attemptedAt: iso("2026-01-01T00:05:00.000Z"),
    },
  ],
  createdAt: iso("2026-01-01T00:00:00.000Z"),
  updatedAt: iso("2026-01-01T00:05:00.000Z"),
  metadata: { source: "test" },
};

function event(n: number): AuditEvent {
  return {
    id: brand(`sqlite_evt_${n}`),
    type: "system_error",
    merchantId: brand("mer_sqlite"),
    actorType: "system",
    actorId: "test",
    summary: `event ${n}`,
    data: { n },
    occurredAt: iso(new Date(2026, 0, 1, 0, 0, n).toISOString()),
  };
}

describe("createSqliteDatabase", () => {
  it("creates the file and applies every migration once, recording them like Prisma", () => {
    expect(applyMigrations(db.sqlite, MIGRATIONS)).toEqual([]);
    const rows = db.sqlite
      .prepare(`SELECT checksum, applied_steps_count FROM "_prisma_migrations"`)
      .all();
    expect(rows.length).toBeGreaterThanOrEqual(4);
    expect(
      rows.every((r) => String(r.checksum).length === 64 && r.applied_steps_count === 1),
    ).toBe(true);
  });

  it("round-trips a transaction with ordered attempts, and re-saves with fewer", async () => {
    await db.transactions.save(transaction);
    expect(await db.transactions.findById(transaction.id)).toEqual(transaction);
    expect(await db.transactions.findByMerchant(transaction.merchantId)).toHaveLength(1);

    const trimmed = { ...transaction, attempts: transaction.attempts.slice(0, 1) };
    await db.transactions.save(trimmed);
    expect((await db.transactions.findById(transaction.id))?.attempts).toHaveLength(1);
  });

  it("round-trips a revenue risk, including its boolean", async () => {
    const risk = {
      transactionId: transaction.id,
      riskScore: 0.7,
      recoverabilityScore: 0.4,
      expectedRecoveryAmount: { amount: 4_938, currency: "INR" },
      failureReason: {
        code: "issuer_decline" as const,
        description: "d",
        recoverable: true,
        severity: "medium" as const,
        confidence: 0.8,
        evidence: ["e1"],
      },
      priority: "high" as const,
      recommendedStrategy: "retry_payment" as const,
      explanation: "x",
      assessedAt: iso("2026-01-02T00:00:00.000Z"),
    };
    await db.revenueRisks.save(risk);
    expect(await db.revenueRisks.findByTransaction(transaction.id)).toEqual(risk);
  });

  it("round-trips users, recovery actions, customers and merchants", async () => {
    const user = {
      id: brand<string, "UserId">("usr_sqlite"),
      email: "sqlite@example.com",
      passwordHash: "hash",
      merchantId: brand<string, "MerchantId">("mer_sqlite"),
      createdAt: iso("2026-01-01T00:00:00.000Z"),
      failedLoginAttempts: 2,
      lockedUntil: null,
    };
    await db.users.save(user);
    expect(await db.users.findByEmail(user.email)).toEqual(user);

    const action = {
      id: brand<string, "RecoveryActionId">("act_sqlite"),
      transactionId: transaction.id,
      type: "payment_link" as const,
      strategy: "send_payment_link" as const,
      status: "pending" as const,
      metadata: { simulationMode: false },
    };
    await db.recoveryActions.save(action);
    await db.recoveryActions.save({ ...action, status: "succeeded" });
    expect((await db.recoveryActions.findById(action.id))?.status).toBe("succeeded");
    expect(await db.recoveryActions.findByTransaction(transaction.id)).toHaveLength(1);

    const customer = {
      id: brand<string, "CustomerId">("cus_sqlite"),
      merchantId: brand<string, "MerchantId">("mer_sqlite"),
      email: "c@example.com",
      createdAt: iso("2026-01-01T00:00:00.000Z"),
    };
    await db.customers.save(customer);
    expect(await db.customers.findById(customer.id)).toMatchObject(customer);

    const merchant = {
      id: brand<string, "MerchantId">("mer_sqlite"),
      name: "M",
      email: "m@example.com",
      defaultCurrency: "INR",
      createdAt: iso("2026-01-01T00:00:00.000Z"),
    };
    await db.merchants.save(merchant);
    expect(await db.merchants.findById(merchant.id)).toMatchObject(merchant);
  });

  it("hash-chains audit events and detects an edit", async () => {
    await Promise.all(
      Array.from({ length: 20 }, (_, n) => db.auditEvents.append(event(n))),
    );
    expect(db.verifyAuditChain()).toMatchObject({ verified: true, checked: 20 });
    expect(await db.auditEvents.findByMerchant(brand("mer_sqlite"))).toHaveLength(20);

    db.sqlite.prepare(`UPDATE "AuditEvent" SET summary = 'x' WHERE seq = 5`).run();
    expect(db.verifyAuditChain()).toMatchObject({ verified: false, brokenAtSeq: 5 });
    db.sqlite.prepare(`UPDATE "AuditEvent" SET summary = 'event 4' WHERE seq = 5`).run();
  });

  it("shares the file with Prisma: same rows, same chain", async () => {
    const fromPrisma = await new PrismaTransactionRepository(prisma).findById(
      transaction.id,
    );
    expect(fromPrisma?.amount).toEqual(transaction.amount);
    expect(await verifyAuditChain(prisma)).toMatchObject({ verified: true, checked: 20 });
  });
});
