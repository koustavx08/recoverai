import { randomUUID } from "node:crypto";
import { userInfo } from "node:os";
import { z } from "zod";
import type {
  AuditEvent,
  ISODateString,
  Logger,
  Metadata,
  RecoveryAction,
  RecoveryActionStatus,
  RecoveryOutcome,
  RecoveryStrategyType,
} from "@recoverai/core";
import { brand } from "@recoverai/core";
import {
  DeterministicVerificationAgent,
  LiveRecoveryAgent,
  SimulatedRecoveryAgent,
  redactSecrets,
  verifyRecoveryExecution,
  type RecoveryAgent,
  type RecoveryExecutionOutcome,
  type RecoveryExecutionRequest,
  type RecoveryExecutionResult,
  type RecoveryVerificationOutcome,
} from "@recoverai/agents";
import { RecoveryExecutionSimulator } from "@recoverai/integrations";
import { createPrismaDatabase } from "@recoverai/database";
import type { NormalizedTransaction } from "@recoverai/analysis";
import {
  DEFAULT_PIPELINE_FILE,
  buildStrategyContext,
  isCommandResult,
  resolveAIProvider,
} from "./pipeline-context.js";
import { buildLiveProviders, NO_LIVE_PROVIDERS_MESSAGE, type LiveProviders } from "./live-providers.js";
import { errorResult, type CommandName, type CommandResult } from "./types.js";
import { formatMoney } from "../utils/format.js";

export const recoverOptionsSchema = z.object({
  transaction: z.string().min(1, "transaction is required, e.g. --transaction txn_00002"),
  file: z.string().optional(),
  json: z.boolean().optional().default(false),
  /** Explicit seed override for the deterministic simulator — same transaction + strategy + seed always reproduces the same outcome. */
  seed: z.string().optional(),
  /** Execute through a real provider (Razorpay payment link / SMTP email) instead of the simulator. */
  live: z.boolean().optional().default(false),
  /** Customer email for a live payment link or email — used for this run only, never stored. */
  email: z.string().email().optional(),
});
export type RecoverOptions = z.infer<typeof recoverOptionsSchema>;

export const approveOptionsSchema = z.object({
  action: z.string().min(1, "action id is required"),
  /** Who is approving — defaults to the OS user running the CLI. */
  approver: z.string().min(1).optional(),
  email: z.string().email().optional(),
  json: z.boolean().optional().default(false),
});
export type ApproveOptions = z.infer<typeof approveOptionsSchema>;

export const checkOptionsSchema = z.object({
  action: z.string().min(1, "action id is required"),
});
export type CheckOptions = z.infer<typeof checkOptionsSchema>;

/** RecoveryOutcome -> RecoveryActionStatus (both `@recoverai/core`, both bounded) — lets an execution reuse the existing RecoveryActionRepository abstraction rather than a new persistence type. */
const OUTCOME_TO_ACTION_STATUS: Readonly<Record<RecoveryOutcome, RecoveryActionStatus>> = {
  success: "succeeded",
  failure: "failed",
  pending: "pending",
  blocked: "cancelled",
  not_executed: "skipped",
};

function now(): ISODateString {
  return brand<string, "ISODateString">(new Date().toISOString());
}

function modeLabel(result: RecoveryExecutionResult): string {
  return result.simulationMode ? "SIMULATED" : "LIVE";
}

function toRecoveryAction(outcome: RecoveryExecutionOutcome, sourceFile: string): RecoveryAction {
  const { result } = outcome;
  const pick = (key: string) => result.metadata[key] ?? null;
  return {
    id: brand<string, "RecoveryActionId">(result.executionId),
    transactionId: brand<string, "TransactionId">(result.transactionId),
    type: result.action,
    strategy: result.strategy,
    status: OUTCOME_TO_ACTION_STATUS[result.outcome],
    executedAt: brand<string, "ISODateString">(result.executedAt),
    metadata: {
      simulationMode: result.simulationMode,
      outcome: result.outcome,
      recoveredAmount: result.recoveredAmount.amount,
      recoveredCurrency: result.recoveredAmount.currency,
      awaitingApproval: result.metadata.awaitingApproval === true,
      provider: pick("provider"),
      providerReference: pick("providerReference"),
      // `recoverai approve` re-derives the strategy from the same data.
      sourceFile,
    },
  };
}

export function buildRecoveryExecutionAuditEvent(
  transaction: NormalizedTransaction,
  agentId: string,
  outcome: RecoveryExecutionOutcome,
): AuditEvent {
  const { result } = outcome;
  return {
    id: brand<string, "AuditEventId">(randomUUID()),
    type: "recovery_action_executed",
    merchantId: transaction.merchantId,
    transactionId: transaction.id,
    actorType: "agent",
    actorId: agentId,
    summary: `${modeLabel(result)} recovery execution for strategy "${result.strategy}" resulted in "${result.outcome}".`,
    data: {
      simulationMode: result.simulationMode,
      strategy: result.strategy,
      action: result.action,
      outcome: result.outcome,
      recoveredAmount: result.recoveredAmount.amount,
      recoveredCurrency: result.recoveredAmount.currency,
      blockedReason: result.blockedReason ?? null,
      executionId: result.executionId,
      provider: result.metadata.provider ?? null,
      providerReference: result.metadata.providerReference ?? null,
      latencyMs: outcome.meta.latencyMs,
    },
    occurredAt: now(),
  };
}

export function buildRecoveryVerificationAuditEvent(
  transaction: NormalizedTransaction,
  agentId: string,
  outcome: RecoveryVerificationOutcome,
): AuditEvent {
  const { verification } = outcome;
  return {
    id: brand<string, "AuditEventId">(randomUUID()),
    type: "recovery_verified",
    merchantId: transaction.merchantId,
    transactionId: transaction.id,
    actorType: "agent",
    actorId: agentId,
    summary: `Verification agent marked execution "${verification.executionId}" as ${verification.verified ? "VERIFIED" : "INVALID"}.`,
    data: {
      verified: verification.verified,
      reasons: verification.reasons.join("; "),
      executionId: verification.executionId,
      latencyMs: outcome.meta.latencyMs,
    },
    occurredAt: now(),
  };
}

interface RecoveryRun {
  readonly command: Extract<CommandName, "recover" | "approve">;
  readonly transactionId: string;
  readonly filePath: string;
  readonly live: boolean;
  readonly json: boolean;
  readonly seed?: string;
  readonly email?: string;
  /** Set by `approve` only: resumes this pending execution, approved by this person, if the strategy hasn't changed. */
  readonly approval?: { readonly executionId: string; readonly approvedBy: string; readonly strategy: RecoveryStrategyType };
}

/**
 * ingest -> classify -> risk-score -> diagnose -> select strategy ->
 * policy-checked execution (simulated, or live through a real provider) ->
 * independent verification -> audit trail. Shared by `recover` and
 * `approve`.
 */
async function runRecovery(run: RecoveryRun, logger: Logger, liveProviders?: LiveProviders): Promise<CommandResult> {
  let agent: RecoveryAgent;
  if (run.live) {
    const providers = liveProviders ?? buildLiveProviders();
    if (Object.keys(providers).length === 0) return errorResult(run.command, NO_LIVE_PROVIDERS_MESSAGE);
    agent = new LiveRecoveryAgent({
      providers,
      actionMetadata: run.email ? { recipientEmail: run.email } : undefined,
    });
  } else {
    agent = new SimulatedRecoveryAgent({ simulationProvider: new RecoveryExecutionSimulator() });
  }

  const context = await buildStrategyContext(run.transactionId, run.filePath, resolveAIProvider(), logger, run.command);
  if (isCommandResult(context)) return context;

  const { transaction, diagnosisOutcome, strategyOutcome, expectedRecoveryAmount, hasAlternateMethodHistory } =
    context;
  const db = createPrismaDatabase();

  if (run.approval) {
    // Approval is for one specific strategy — if re-diagnosis now picks a
    // different one, the human never approved what would run.
    if (strategyOutcome.decision.strategy !== run.approval.strategy) {
      return errorResult(
        run.command,
        `Strategy changed since approval was requested ("${run.approval.strategy}" -> "${strategyOutcome.decision.strategy}"). Re-run \`recoverai recover\` and approve the new action instead.`,
      );
    }
    await db.auditEvents.append({
      id: brand<string, "AuditEventId">(randomUUID()),
      type: "recovery_approved",
      merchantId: transaction.merchantId,
      transactionId: transaction.id,
      actorType: "user",
      actorId: run.approval.approvedBy,
      summary: `${run.approval.approvedBy} approved ${run.live ? "LIVE" : "SIMULATED"} execution "${run.approval.executionId}" (strategy "${run.approval.strategy}").`,
      data: { executionId: run.approval.executionId, strategy: run.approval.strategy, live: run.live },
      occurredAt: now(),
    });
  }

  const request: RecoveryExecutionRequest = {
    transactionId: transaction.id,
    amount: transaction.amount,
    paymentMethod: transaction.paymentMethod,
    attemptCount: transaction.attemptCount,
    diagnosis: diagnosisOutcome.diagnosis,
    strategyDecision: strategyOutcome.decision,
    expectedRecoveryAmount,
    hasSucceededWithAlternateMethod: hasAlternateMethodHistory,
    executionContext: {
      simulationMode: !run.live,
      seed: run.seed,
      approvedBy: run.approval?.approvedBy,
      executionId: run.approval?.executionId,
    },
  };

  const executionOutcome = await agent.executeRecovery(request, { logger });
  const verificationAgent = new DeterministicVerificationAgent();
  const verificationOutcome = await verificationAgent.verifyRecovery(executionOutcome.result, { logger });

  await db.recoveryActions.save(toRecoveryAction(executionOutcome, run.filePath));
  await db.auditEvents.append(buildRecoveryExecutionAuditEvent(transaction, agent.id, executionOutcome));
  await db.auditEvents.append(
    buildRecoveryVerificationAuditEvent(transaction, verificationAgent.id, verificationOutcome),
  );

  logger.log("info", "recovery execution completed", {
    transactionId: transaction.id,
    strategy: executionOutcome.result.strategy,
    outcome: executionOutcome.result.outcome,
    simulationMode: executionOutcome.result.simulationMode,
    verified: verificationOutcome.verification.verified,
  });

  return {
    status: "recovered",
    command: run.command,
    transactionId: transaction.id,
    diagnosis: diagnosisOutcome.diagnosis,
    decision: strategyOutcome.decision,
    execution: executionOutcome.result,
    executionMeta: executionOutcome.meta,
    verification: verificationOutcome.verification,
    json: run.json,
  };
}

/** `recoverai recover`: simulated by default; `--live` executes through a real provider. */
export async function runRecover(
  options: RecoverOptions,
  logger: Logger,
  liveProviders?: LiveProviders,
): Promise<CommandResult> {
  logger.log("debug", "recover service invoked", { transaction: options.transaction, seed: options.seed, live: options.live });
  return runRecovery(
    {
      command: "recover",
      transactionId: options.transaction,
      filePath: options.file ?? DEFAULT_PIPELINE_FILE,
      live: options.live,
      json: options.json,
      seed: options.seed,
      email: options.email,
    },
    logger,
    liveProviders,
  );
}

/**
 * `recoverai approve <actionId>`: the human-approval step. Resumes a
 * pending, approval-gated execution in the same mode it was requested in
 * (live or simulated), after re-running the whole pipeline and confirming
 * the strategy is still the one being approved.
 */
export async function runApprove(
  options: ApproveOptions,
  logger: Logger,
  liveProviders?: LiveProviders,
): Promise<CommandResult> {
  const db = createPrismaDatabase();
  const action = await db.recoveryActions.findById(brand(options.action));
  if (!action) return errorResult("approve", `Recovery action "${options.action}" was not found.`);
  if (action.status !== "pending" || action.metadata?.awaitingApproval !== true) {
    return errorResult("approve", `Recovery action "${options.action}" is not awaiting approval (status: ${action.status}).`);
  }

  const sourceFile = action.metadata.sourceFile;
  return runRecovery(
    {
      command: "approve",
      transactionId: action.transactionId,
      filePath: typeof sourceFile === "string" ? sourceFile : DEFAULT_PIPELINE_FILE,
      live: action.metadata.simulationMode === false,
      json: options.json,
      email: options.email,
      approval: {
        executionId: action.id,
        approvedBy: options.approver ?? userInfo().username,
        strategy: action.strategy,
      },
    },
    logger,
    liveProviders,
  );
}

/**
 * `recoverai check <actionId>`: asks the real provider whether a dispatched
 * live action (e.g. a payment link) has actually recovered money. Only a
 * provider-confirmed, independently verified payment ever marks an action
 * `succeeded`.
 */
export async function runCheck(
  options: CheckOptions,
  logger: Logger,
  liveProviders?: LiveProviders,
): Promise<CommandResult> {
  const db = createPrismaDatabase();
  const action = await db.recoveryActions.findById(brand(options.action));
  if (!action) return errorResult("check", `Recovery action "${options.action}" was not found.`);

  const metadata: Metadata = action.metadata ?? {};
  const { provider: providerName, providerReference } = metadata;
  if (metadata.simulationMode !== false || typeof providerReference !== "string" || typeof providerName !== "string") {
    return errorResult("check", `Recovery action "${options.action}" was never dispatched to a live provider — nothing to check.`);
  }
  if (action.status !== "pending") {
    return { status: "ok", command: "check", message: `Already resolved: status ${action.status}.` };
  }

  const provider = Object.values(liveProviders ?? buildLiveProviders()).find((p) => p.name === providerName);
  if (!provider) return errorResult("check", `Provider "${providerName}" is not configured.`);

  const transaction = await db.transactions.findById(action.transactionId);
  if (!transaction) return errorResult("check", `Transaction "${action.transactionId}" was not found.`);

  let confirmation;
  try {
    confirmation = await provider.verify(action);
  } catch (error) {
    return errorResult("check", redactSecrets(error instanceof Error ? error.message : String(error)));
  }

  const recovered = confirmation.recoveredAmount;
  if (!confirmation.succeeded || !recovered || recovered.amount <= 0) {
    return { status: "ok", command: "check", message: `Still pending — ${redactSecrets(confirmation.notes ?? "no payment yet")}` };
  }

  const result: RecoveryExecutionResult = {
    executionId: action.id,
    transactionId: action.transactionId,
    strategy: action.strategy,
    action: action.type,
    outcome: "success",
    recoveredAmount: recovered,
    simulationMode: false,
    executedAt: action.executedAt ?? now(),
    metadata: { simulated: false, provider: providerName, providerReference },
  };
  const verification = verifyRecoveryExecution(result);
  if (!verification.verified) {
    return errorResult("check", `Provider reported payment, but verification failed: ${verification.reasons.join("; ")}`);
  }

  await db.recoveryActions.save({
    ...action,
    status: "succeeded",
    metadata: { ...metadata, outcome: "success", recoveredAmount: recovered.amount, recoveredCurrency: recovered.currency, verifiedAt: now() },
  });
  await db.auditEvents.append({
    id: brand<string, "AuditEventId">(randomUUID()),
    type: "recovery_verified",
    merchantId: transaction.merchantId,
    transactionId: transaction.id,
    actorType: "system",
    actorId: provider.name,
    summary: `LIVE recovery confirmed by ${provider.name}: ${formatMoney(recovered)} recovered.`,
    data: {
      verified: true,
      executionId: action.id,
      providerReference,
      recoveredAmount: recovered.amount,
      recoveredCurrency: recovered.currency,
    },
    occurredAt: now(),
  });

  logger.log("info", "live recovery confirmed", { actionId: action.id, provider: provider.name });
  return {
    status: "ok",
    command: "check",
    message: `Recovered ${formatMoney(recovered)}, confirmed by ${provider.name}.`,
  };
}
