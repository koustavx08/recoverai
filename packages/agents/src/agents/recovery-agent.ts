import type { RecoveryExecutionResult } from "../recovery/schema.js";
import type { RecoveryExecutionRequest } from "../recovery/types.js";
import type { AgentContext } from "./types.js";

export interface RecoveryExecutionMeta {
  readonly latencyMs: number;
  /** `false` only for a `LiveRecoveryAgent` run. */
  readonly simulationMode: boolean;
}

export interface RecoveryExecutionOutcome {
  readonly result: RecoveryExecutionResult;
  readonly meta: RecoveryExecutionMeta;
}

/**
 * Stage 5: turns a validated `StrategyDecision` into a bounded, policy-
 * checked recovery attempt — see `../recovery/` for `SimulatedRecoveryAgent`
 * (default everywhere) and `LiveRecoveryAgent` (explicit operator-run live
 * commands only). Never bypasses `RecoveryExecutionPolicy`; never claims
 * money was recovered before independent verification (`VerificationAgent`).
 */
export interface RecoveryAgent {
  readonly id: string;
  executeRecovery(
    request: RecoveryExecutionRequest,
    context: AgentContext,
  ): Promise<RecoveryExecutionOutcome>;
}
