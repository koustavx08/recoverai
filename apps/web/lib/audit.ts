import type { NormalizedTransaction } from "@recoverai/analysis";
import { BatchRecoveryPipeline, RecoveryPipeline, type PipelineResult } from "@recoverai/agents";
import type { AuditChainReport } from "@recoverai/database/sqlite";
import { getDatabase } from "./db";
import { brand, type AuditEvent, type Logger, type MerchantId } from "@recoverai/core";
import {
  buildFactsList,
  buildPipelineAgents,
  loadPersistedTransactions,
  PERSISTED_SOURCE_LABEL,
  repoDataPath,
  resolveProvider,
} from "./pipeline-runtime";

const SAMPLE_DATA_PATH = repoDataPath("samples", "transactions.json");

const consoleLogger: Logger = {
  log(level, message, context) {
    if (level === "warn" || level === "error") console.error(`[audit:${level}]`, message, context ?? {});
  },
};

/**
 * Turns one real `PipelineResult` into the `AuditEvent`s a completed run of
 * it would produce — one per stage that actually ran. All stages of one
 * transaction share that transaction's pipeline `completedAt` timestamp
 * (the orchestrator only records start/end for the whole run, not a
 * timestamp per stage), so ordering within a transaction is stage order,
 * not a finer-grained clock reading. Every field is read from the real
 * stage output — nothing here is invented for display.
 */
function buildAuditEvents(transaction: NormalizedTransaction, result: PipelineResult): AuditEvent[] {
  const events: AuditEvent[] = [];
  const occurredAt = result.metadata.completedAt as AuditEvent["occurredAt"];
  const merchantId = transaction.merchantId;
  const transactionId = transaction.id;

  const push = (
    stageKey: string,
    type: AuditEvent["type"],
    actorId: string,
    summary: string,
    data: AuditEvent["data"],
  ) => {
    events.push({
      id: brand<string, "AuditEventId">(`${transactionId}:${stageKey}`),
      type,
      merchantId,
      transactionId,
      actorType: "agent",
      actorId,
      summary,
      data,
      occurredAt,
    });
  };

  if (result.detection) {
    const { detected, actionable, severity, reason } = result.detection.result;
    push(
      "detection",
      "agent_decision_recorded",
      "detection-agent",
      detected
        ? `Detection found this transaction ${actionable ? "actionable" : "not actionable"} (severity: ${severity}).`
        : "Detection found nothing to act on.",
      { detected, actionable, severity, reason },
    );
  }

  if (result.prioritization) {
    const { priority, score } = result.prioritization.result;
    push(
      "prioritization",
      "risk_assessed",
      "prioritization-agent",
      `Prioritized as "${priority}" (score ${score}/100).`,
      { priority, score },
    );
  }

  if (result.diagnosis) {
    const { category, confidence } = result.diagnosis.diagnosis;
    const { mode } = result.diagnosis.meta;
    push(
      "diagnosis",
      "agent_decision_recorded",
      "diagnosis-agent",
      `Diagnosis agent produced a "${category}" diagnosis (${mode} mode).`,
      { category, confidence, mode },
    );
  }

  if (result.strategy) {
    const { strategy, requiresHumanApproval } = result.strategy.decision;
    const { mode } = result.strategy.meta;
    push(
      "strategy",
      "strategy_selected",
      "strategy-agent",
      `Strategy agent selected "${strategy}" (${mode} mode).`,
      { strategy, requiresHumanApproval, mode },
    );
  }

  if (result.execution) {
    const { action, outcome, simulationMode, blockedReason } = result.execution.result;
    push(
      "execution",
      "recovery_action_executed",
      "recovery-agent",
      `Recovery agent ${outcome === "success" || outcome === "failure" ? "simulated" : "attempted"} "${action}" — outcome: ${outcome}.`,
      { action, outcome, simulationMode, blockedReason: blockedReason ?? null },
    );
  }

  if (result.verification) {
    const { verified, reasons } = result.verification.verification;
    push(
      "verification",
      "recovery_verified",
      "verification-agent",
      `Verification ${verified ? "passed" : "failed"} for this recovery execution.`,
      { verified, reasonCount: reasons.length },
    );
  }

  return events;
}

export interface AuditTrailView {
  readonly file: string;
  readonly events: readonly AuditEvent[];
}

/**
 * Server-only: runs the real `RecoveryPipeline` over every transaction
 * persisted to the durable store (the bundled sample dataset, seeded on
 * every call, plus anything separately ingested via `recoverai ingest`)
 * and derives the audit trail every stage that ran would have produced —
 * the same shape `recoverai pipeline run` and `recoverai recover` persist
 * via `AuditEventRepository`. This view is still computed fresh per
 * request (not read back from `AuditEventRepository` itself) — a page
 * load is not recorded as a permanent audit event, which would make every
 * refresh a new "real" entry.
 */
export async function loadAuditTrail(merchantId: MerchantId): Promise<AuditTrailView | null> {
  try {
    const db = getDatabase();
    const transactions = await loadPersistedTransactions(db, SAMPLE_DATA_PATH, merchantId);
    if (transactions.length === 0) return null;

    const provider = resolveProvider();
    const agents = buildPipelineAgents(provider);
    const pipeline = new RecoveryPipeline(agents, { logger: consoleLogger });
    const batchPipeline = new BatchRecoveryPipeline(pipeline);

    const factsList = buildFactsList(transactions);
    const batch = await batchPipeline.run(factsList);

    const transactionsById = new Map(transactions.map((t) => [t.id, t]));
    const events = batch.results.flatMap((result) => {
      const transaction = transactionsById.get(result.transactionId);
      return transaction ? buildAuditEvents(transaction, result) : [];
    });

    const sorted = [...events].sort((a, b) => (a.occurredAt < b.occurredAt ? 1 : -1));

    return { file: PERSISTED_SOURCE_LABEL, events: sorted };
  } catch {
    return null;
  }
}

/** Newest recorded events shown per page — the full log stays in the database. */
export const RECORDED_EVENTS_LIMIT = 200;

export type AuditFeed = "recovery" | "access";

const ACCESS_TYPES: ReadonlySet<AuditEvent["type"]> = new Set([
  "user_signed_in",
  "user_sign_in_failed",
  "user_signed_out",
  "user_created",
  "user_password_reset",
]);

export interface RecordedAuditEvent {
  readonly event: AuditEvent;
  /** Position in the hash chain; null for events written before the chain existed. */
  readonly seq: number | null;
  /** Readable actor: an email for people, a named agent or tool otherwise. */
  readonly actor: string;
}

export interface RecordedAuditView {
  readonly feed: AuditFeed;
  readonly events: readonly RecordedAuditEvent[];
  readonly counts: Readonly<Record<AuditFeed, number>>;
  readonly chain: AuditChainReport;
}

function agentName(actorId: string): string {
  if (actorId === "recoverai-cli") return "CLI";
  return actorId
    .replace(/-agent$/, " agent")
    .replace(/-/g, " ")
    .replace(/^./, (c) => c.toUpperCase());
}

/**
 * Server-only: the merchant's events actually written to the durable,
 * hash-chained store (CLI runs, approvals, sign-ins), newest first, split
 * into recovery activity and account access, plus whether the chain still
 * verifies. Read-only — a page view writes nothing.
 */
export async function loadRecordedAuditEvents(merchantId: MerchantId, feed: AuditFeed = "recovery"): Promise<RecordedAuditView | null> {
  try {
    const db = getDatabase();
    const all = await db.auditEvents.findByMerchant(merchantId);
    const seqRows = db.sqlite
      .prepare(`SELECT id, seq FROM "AuditEvent" WHERE merchantId = ?`)
      .all(merchantId) as { id: string; seq: number | null }[];
    const seqById = new Map(seqRows.map((row) => [row.id, row.seq]));

    const userEmails = new Map<string, string>();
    for (const event of all) {
      if (event.actorType === "user" && !userEmails.has(event.actorId)) {
        const user = await db.users.findById(brand<string, "UserId">(event.actorId));
        userEmails.set(event.actorId, user?.email ?? "A signed-in user");
      }
    }

    const isAccess = (event: AuditEvent) => ACCESS_TYPES.has(event.type);
    const selected = all.filter((event) => (feed === "access" ? isAccess(event) : !isAccess(event)));
    const events = [...selected]
      .reverse()
      .slice(0, RECORDED_EVENTS_LIMIT)
      .map((event) => ({
        event,
        seq: seqById.get(event.id) ?? null,
        actor: event.actorType === "user" ? (userEmails.get(event.actorId) ?? event.actorId) : agentName(event.actorId),
      }));

    return {
      feed,
      events,
      counts: { recovery: all.filter((e) => !isAccess(e)).length, access: all.filter(isAccess).length },
      chain: db.verifyAuditChain(),
    };
  } catch {
    return null;
  }
}
