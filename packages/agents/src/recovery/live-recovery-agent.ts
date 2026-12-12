import type { Metadata, RecoveryAction, RecoveryActionType } from "@recoverai/core";
import { brand } from "@recoverai/core";
import type { RecoveryActionProvider } from "@recoverai/integrations";
import type {
  RecoveryAgent,
  RecoveryExecutionOutcome,
} from "../agents/recovery-agent.js";
import type { AgentContext } from "../agents/types.js";
import {
  buildBlockedResult,
  buildLiveResult,
  buildNotExecutedResult,
  buildPendingResult,
} from "./deterministic-execution.js";
import { canExecute } from "./policy.js";
import type { RecoveryExecutionRequest } from "./types.js";

export interface LiveRecoveryAgentOptions {
  /** Real providers keyed by the action they fulfil. An action with no provider is blocked, never simulated. */
  readonly providers: Partial<Record<RecoveryActionType, RecoveryActionProvider>>;
  /** Per-run inputs the provider needs (e.g. `recipientEmail`). Passed to the provider only — never written into the result. */
  readonly actionMetadata?: Metadata;
}

/**
 * The live Recovery Agent: same `canExecute()` gate and same
 * blocked/not_executed/pending branches as `SimulatedRecoveryAgent`, but a
 * policy-allowed, approved action goes to a real `RecoveryActionProvider`
 * instead of the simulator. Only ever constructed by an explicit operator
 * command (`recoverai recover --live`, `recoverai approve`) — never by
 * `RecoveryPipeline`, the batch pipeline, or the dashboard.
 */
export class LiveRecoveryAgent implements RecoveryAgent {
  readonly id = "live-recovery-agent";

  constructor(private readonly options: LiveRecoveryAgentOptions) {}

  async executeRecovery(
    request: RecoveryExecutionRequest,
    context: AgentContext,
  ): Promise<RecoveryExecutionOutcome> {
    const startedAt = Date.now();
    const now = new Date();
    const finish = (
      result: RecoveryExecutionOutcome["result"],
    ): RecoveryExecutionOutcome => ({
      result,
      meta: { latencyMs: Date.now() - startedAt, simulationMode: false },
    });

    if (request.executionContext.simulationMode) {
      throw new Error(
        "LiveRecoveryAgent only runs live requests (executionContext.simulationMode: false).",
      );
    }

    const decision = canExecute(request);
    if (!decision.allowed) {
      return finish(
        buildBlockedResult(request, decision.executionId, decision.blockedReason, now),
      );
    }

    const { plan } = decision;
    if (plan.action === "none") return finish(buildNotExecutedResult(request, plan, now));
    if (plan.approvalRequired) return finish(buildPendingResult(request, plan, now));

    const provider = this.options.providers[plan.action];
    if (!provider) {
      const reason = `No live provider is configured for action "${plan.action}".`;
      return finish(buildBlockedResult(request, brand(plan.executionId), reason, now));
    }

    const action: RecoveryAction = {
      id: brand<string, "RecoveryActionId">(plan.executionId),
      transactionId: request.transactionId,
      type: plan.action,
      strategy: plan.strategy,
      status: "in_progress",
      executedAt: brand<string, "ISODateString">(now.toISOString()),
      metadata: {
        ...this.options.actionMetadata,
        amount: request.amount.amount,
        currency: request.amount.currency,
      },
    };

    let result: RecoveryExecutionOutcome["result"];
    try {
      result = buildLiveResult(
        request,
        plan,
        provider.name,
        { result: await provider.execute(action) },
        now,
      );
    } catch (error) {
      result = buildLiveResult(request, plan, provider.name, { error }, now);
    }

    context.logger.log("info", "recovery agent: live execution completed", {
      transactionId: request.transactionId,
      action: plan.action,
      provider: provider.name,
      outcome: result.outcome,
    });
    return finish(result);
  }
}
