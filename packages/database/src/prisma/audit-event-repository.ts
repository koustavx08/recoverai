import { brand } from "@recoverai/core";
import type {
  ActorType,
  AuditEvent,
  AuditEventRepository,
  AuditEventType,
  ISODateString,
  MerchantId,
} from "@recoverai/core";
import type { AuditEvent as AuditEventRow, PrismaClient } from "@prisma/client";
import { decodeMetadata, encodeMetadata } from "./mappers.js";
import { AUDIT_CHAIN_GENESIS, hashAuditEvent } from "./audit-chain.js";

const MAX_APPEND_ATTEMPTS = 8;

/**
 * Appends through one client run one at a time. Concurrent interactive
 * SQLite transactions that each read the chain head and then write
 * deadlock on the write lock (seen on CI), so a process never races
 * itself; separate processes (CLI vs. web) fall back to the unique `seq`
 * plus retry below.
 */
const appendQueues = new WeakMap<PrismaClient, Promise<unknown>>();

export function auditEventFromRow(row: AuditEventRow): AuditEvent {
  return {
    id: brand<string, "AuditEventId">(row.id),
    type: row.type as AuditEventType,
    merchantId: brand<string, "MerchantId">(row.merchantId),
    transactionId: row.transactionId
      ? brand<string, "TransactionId">(row.transactionId)
      : undefined,
    actorType: row.actorType as ActorType,
    actorId: row.actorId,
    summary: row.summary,
    data: decodeMetadata(row.data),
    occurredAt: row.occurredAt as ISODateString,
  };
}

/**
 * Audit events are append-only: this repository intentionally has no
 * update or delete operation, and every event is hash-chained to the one
 * before it so an edit or deletion made directly in the database is
 * detectable (`verifyAuditChain`).
 */
export class PrismaAuditEventRepository implements AuditEventRepository {
  constructor(private readonly client: PrismaClient) {}

  async findByMerchant(merchantId: MerchantId): Promise<readonly AuditEvent[]> {
    const rows = await this.client.auditEvent.findMany({
      where: { merchantId },
      orderBy: { occurredAt: "asc" },
    });
    return rows.map(auditEventFromRow);
  }

  /**
   * Appends to the hash chain: reads the current head and inserts the next
   * `seq` in one transaction. `seq` is unique, so two writers racing for the
   * same slot can't fork the chain — the loser retries against the new head.
   */
  append(event: AuditEvent): Promise<void> {
    const previous = appendQueues.get(this.client) ?? Promise.resolve();
    const next = previous.catch(() => undefined).then(() => this.appendNow(event));
    appendQueues.set(this.client, next);
    return next;
  }

  private async appendNow(event: AuditEvent): Promise<void> {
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

    for (let attempt = 1; ; attempt++) {
      try {
        await this.client.$transaction(async (tx) => {
          const head = await tx.auditEvent.findFirst({
            where: { seq: { not: null } },
            orderBy: { seq: "desc" },
            select: { seq: true, hash: true },
          });
          const seq = (head?.seq ?? 0) + 1;
          const prevHash = head?.hash ?? AUDIT_CHAIN_GENESIS;
          await tx.auditEvent.create({
            data: {
              ...content,
              seq,
              prevHash,
              hash: hashAuditEvent(content, seq, prevHash),
            },
          });
        });
        return;
      } catch (error) {
        // Lost a race for `seq` (unique violation) or hit SQLite's write lock.
        if (attempt >= MAX_APPEND_ATTEMPTS) throw error;
        await new Promise((resolve) =>
          setTimeout(resolve, 10 * attempt + Math.random() * 20),
        );
      }
    }
  }
}
