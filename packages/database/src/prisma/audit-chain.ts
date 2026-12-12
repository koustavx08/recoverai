import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { getPrismaClient } from "./client.js";

/** prevHash of the first chained event. */
export const AUDIT_CHAIN_GENESIS = "genesis";

export interface AuditChainContent {
  readonly id: string;
  readonly type: string;
  readonly merchantId: string;
  readonly transactionId: string | null;
  readonly actorType: string;
  readonly actorId: string;
  readonly summary: string;
  readonly data: string | null;
  readonly occurredAt: string;
}

/** sha256 over the previous hash, this event's position, and every stored field. */
export function hashAuditEvent(
  content: AuditChainContent,
  seq: number,
  prevHash: string,
): string {
  const fields = [
    prevHash,
    seq,
    content.id,
    content.type,
    content.merchantId,
    content.transactionId,
    content.actorType,
    content.actorId,
    content.summary,
    content.data,
    content.occurredAt,
  ];
  return createHash("sha256").update(JSON.stringify(fields)).digest("hex");
}

export interface AuditChainReport {
  readonly verified: boolean;
  /** Chained events checked. */
  readonly checked: number;
  /** Events written before the chain existed — not covered by verification. */
  readonly legacyUnchained: number;
  /** Hash of the newest event. Record it somewhere outside this database: truncating the newest events is only detectable against an external copy. */
  readonly headHash: string | null;
  readonly brokenAtSeq?: number;
  readonly reason?: string;
}

/**
 * Walks the chain in `seq` order and recomputes every hash. Detects an
 * edited event (hash mismatch), a deleted or reordered one (seq gap /
 * prevHash mismatch), and an inserted one. Read-only.
 */
export async function verifyAuditChain(
  client: PrismaClient = getPrismaClient(),
): Promise<AuditChainReport> {
  const rows = await client.auditEvent.findMany({
    where: { seq: { not: null } },
    orderBy: { seq: "asc" },
  });
  const legacyUnchained = await client.auditEvent.count({ where: { seq: null } });

  let prevHash = AUDIT_CHAIN_GENESIS;
  for (const [index, row] of rows.entries()) {
    const seq = row.seq as number;
    const broken = (reason: string): AuditChainReport => ({
      verified: false,
      checked: index,
      legacyUnchained,
      headHash: null,
      brokenAtSeq: seq,
      reason,
    });
    if (seq !== index + 1)
      return broken(`expected seq ${index + 1}, found ${seq} — an event is missing`);
    if (row.prevHash !== prevHash)
      return broken("prevHash does not match the previous event — chain was altered");
    if (row.hash !== hashAuditEvent(row, seq, prevHash))
      return broken("hash mismatch — event content was edited");
    prevHash = row.hash;
  }

  return {
    verified: true,
    checked: rows.length,
    legacyUnchained,
    headHash: rows.length > 0 ? prevHash : null,
  };
}
