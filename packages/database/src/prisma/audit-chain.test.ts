import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { brand, type AuditEvent } from "@recoverai/core";
import { PrismaAuditEventRepository } from "./audit-event-repository.js";
import { verifyAuditChain } from "./audit-chain-prisma.js";

// Tampering happens on a throwaway database built from the real migrations —
// never dev.db, which other test files write to concurrently.
const MIGRATIONS = fileURLToPath(new URL("../../prisma/migrations/", import.meta.url));
const CONCURRENT_APPENDS = 25;
const dir = mkdtempSync(path.join(tmpdir(), "recoverai-audit-chain-"));
const databaseUrl = `file:${path.join(dir, "chain.db").replaceAll("\\", "/")}`;
const client = new PrismaClient({ datasourceUrl: databaseUrl });
const repo = new PrismaAuditEventRepository(client);

function event(n: number): AuditEvent {
  return {
    id: brand(`chain_evt_${n}`),
    type: "system_error",
    merchantId: brand("mer_chain"),
    actorType: "system",
    actorId: "test",
    summary: `event ${n}`,
    data: { n },
    occurredAt: brand(new Date(2026, 0, 1, 0, 0, n).toISOString()),
  };
}

beforeAll(async () => {
  // One connection for the schema changes: Prisma pools several SQLite
  // connections, each caching the schema, so a CREATE INDEX on a connection
  // that missed the preceding DROP TABLE fails with "index already exists".
  const migrator = new PrismaClient({
    datasourceUrl: `${databaseUrl}?connection_limit=1`,
  });
  try {
    const migrations = readdirSync(MIGRATIONS, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    for (const name of migrations) {
      const sql = readFileSync(path.join(MIGRATIONS, name, "migration.sql"), "utf8")
        .split("\n")
        .filter((line) => !line.trim().startsWith("--"))
        .join("\n");
      for (const statement of sql
        .split(";")
        .map((s) => s.trim())
        .filter(Boolean)) {
        await migrator.$executeRawUnsafe(statement);
      }
    }
  } finally {
    await migrator.$disconnect();
  }
});

afterAll(async () => {
  await client.$disconnect();
  rmSync(dir, { recursive: true, force: true });
});

describe("audit hash chain", () => {
  it("verifies a chain built by sequential and concurrent appends", async () => {
    for (let n = 1; n <= 3; n++) await repo.append(event(n));
    await Promise.all(
      Array.from({ length: CONCURRENT_APPENDS }, (_, i) => repo.append(event(100 + i))),
    );

    const report = await verifyAuditChain(client);
    expect(report).toMatchObject({
      verified: true,
      checked: 3 + CONCURRENT_APPENDS,
      legacyUnchained: 0,
    });
    expect(report.headHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("detects an edited event", async () => {
    const original = await client.auditEvent.findUniqueOrThrow({ where: { seq: 2 } });
    await client.auditEvent.update({ where: { seq: 2 }, data: { summary: "rewritten" } });

    const report = await verifyAuditChain(client);
    expect(report).toMatchObject({ verified: false, brokenAtSeq: 2 });
    expect(report.reason).toMatch(/edited/);

    await client.auditEvent.update({
      where: { seq: 2 },
      data: { summary: original.summary },
    });
    expect((await verifyAuditChain(client)).verified).toBe(true);
  });

  it("detects a deleted event", async () => {
    await client.auditEvent.delete({ where: { seq: 3 } });
    const report = await verifyAuditChain(client);
    expect(report).toMatchObject({ verified: false, brokenAtSeq: 4 });
    expect(report.reason).toMatch(/missing/);
  });
});
