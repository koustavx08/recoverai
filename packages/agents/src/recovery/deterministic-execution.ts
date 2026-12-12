import type { RecoveryActionId, RecoveryResult } from "@recoverai/core";
import type { RecoverySimulationResult } from "@recoverai/integrations";
import { redactSecrets } from "../security/redact-secrets.js";
import type { RecoveryExecutionPlan, RecoveryExecutionResult } from "./schema.js";
import type { SimulationProfile } from "./simulation-profile.js";
import type { RecoveryExecutionRequest } from "./types.js";

function zeroAmount(currency: string): RecoveryExecutionResult["recoveredAmount"] {
  return { amount: 0, currency };
}

export function buildBlockedResult(
  request: RecoveryExecutionRequest,
  executionId: RecoveryActionId,
  blockedReason: string,
  now: Date,
): RecoveryExecutionResult {
  return {
    executionId,
    transactionId: request.transactionId,
    strategy: request.strategyDecision.strategy,
    action: "none",
    outcome: "blocked",
    recoveredAmount: zeroAmount(request.expectedRecoveryAmount.currency),
    simulationMode: request.executionContext.simulationMode,
    executedAt: now.toISOString(),
    blockedReason,
    metadata: { simulated: request.executionContext.simulationMode, policyBlocked: true },
  };
}

export function buildNotExecutedResult(
  request: RecoveryExecutionRequest,
  plan: RecoveryExecutionPlan,
  now: Date,
): RecoveryExecutionResult {
  return {
    executionId: plan.executionId,
    transactionId: request.transactionId,
    strategy: plan.strategy,
    action: plan.action,
    outcome: "not_executed",
    recoveredAmount: zeroAmount(request.expectedRecoveryAmount.currency),
    simulationMode: request.executionContext.simulationMode,
    executedAt: now.toISOString(),
    metadata: { simulated: request.executionContext.simulationMode, reason: "strategy is no_action" },
  };
}

export function buildPendingResult(
  request: RecoveryExecutionRequest,
  plan: RecoveryExecutionPlan,
  now: Date,
): RecoveryExecutionResult {
  return {
    executionId: plan.executionId,
    transactionId: request.transactionId,
    strategy: plan.strategy,
    action: plan.action,
    outcome: "pending",
    recoveredAmount: zeroAmount(request.expectedRecoveryAmount.currency),
    simulationMode: request.executionContext.simulationMode,
    executedAt: now.toISOString(),
    metadata: {
      simulated: request.executionContext.simulationMode,
      awaitingApproval: true,
      reason: `requires human approval — run \`recoverai approve ${plan.executionId}\``,
    },
  };
}

export function buildSimulatedResult(
  request: RecoveryExecutionRequest,
  plan: RecoveryExecutionPlan,
  simulation: RecoverySimulationResult,
  profile: SimulationProfile,
  now: Date,
): RecoveryExecutionResult {
  return {
    executionId: plan.executionId,
    transactionId: request.transactionId,
    strategy: plan.strategy,
    action: plan.action,
    outcome: simulation.succeeded ? "success" : "failure",
    recoveredAmount: simulation.succeeded
      ? request.expectedRecoveryAmount
      : zeroAmount(request.expectedRecoveryAmount.currency),
    simulationMode: request.executionContext.simulationMode,
    executedAt: now.toISOString(),
    metadata: {
      simulated: true,
      probabilityOfSuccess: Number(profile.probabilityOfSuccess.toFixed(4)),
      roll: Number(simulation.roll.toFixed(4)),
    },
  };
}

/**
 * Result of a real provider call. Money is never recovered at execution
 * time — a dispatched link/message is `pending` until `recoverai check`
 * sees the provider confirm payment. A provider that dispatched nothing
 * (no `providerReference`) or threw is a `failure`.
 */
export function buildLiveResult(
  request: RecoveryExecutionRequest,
  plan: RecoveryExecutionPlan,
  provider: string,
  outcome: { readonly result: RecoveryResult } | { readonly error: unknown },
  now: Date,
): RecoveryExecutionResult {
  const base = {
    executionId: plan.executionId,
    transactionId: request.transactionId,
    strategy: plan.strategy,
    action: plan.action,
    recoveredAmount: zeroAmount(request.expectedRecoveryAmount.currency),
    simulationMode: false,
    executedAt: now.toISOString(),
  };

  if ("error" in outcome) {
    const message = outcome.error instanceof Error ? outcome.error.message : String(outcome.error);
    return {
      ...base,
      outcome: "failure",
      metadata: { simulated: false, provider, error: redactSecrets(message) },
    };
  }

  const { providerReference, notes } = outcome.result;
  return {
    ...base,
    outcome: providerReference ? "pending" : "failure",
    metadata: {
      simulated: false,
      provider,
      providerReference: providerReference ?? null,
      awaitingCustomer: Boolean(providerReference),
      notes: notes ? redactSecrets(notes) : null,
    },
  };
}
