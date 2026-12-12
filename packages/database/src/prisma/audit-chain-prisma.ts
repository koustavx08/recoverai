import type { PrismaClient } from "@prisma/client";
import { verifyAuditChainRows, type AuditChainReport } from "./audit-chain.js";
import { getPrismaClient } from "./client.js";

/** Verifies the audit hash chain stored behind a Prisma client. Read-only. */
export async function verifyAuditChain(
  client: PrismaClient = getPrismaClient(),
): Promise<AuditChainReport> {
  const rows = await client.auditEvent.findMany({
    where: { seq: { not: null } },
    orderBy: { seq: "asc" },
  });
  const legacyUnchained = await client.auditEvent.count({ where: { seq: null } });
  return verifyAuditChainRows(rows, legacyUnchained);
}
