import type { Money, PaymentMethod, TransactionId } from "@recoverai/core";
import type { Diagnosis } from "../diagnosis/schema.js";
import type { StrategyDecision } from "../strategy/schema.js";

/**
 * `simulationMode` is `true` everywhere except an explicit, operator-run
 * live command (`recoverai recover --live`, `recoverai approve`) —
 * `RecoveryPipeline`, the batch pipeline, and the dashboard always pass
 * `true`. A live request is only ever executed by `LiveRecoveryAgent`.
 */
export interface RecoveryExecutionContext {
  readonly simulationMode: boolean;
  /** Optional explicit seed override for reproducibility (e.g. the CLI's `--seed`); defaults to a seed derived from transactionId + strategy + action when omitted. */
  readonly seed?: string;
  /** Who approved this execution (set only by `recoverai approve`). Without it, a strategy that `requiresHumanApproval` resolves to `pending`. */
  readonly approvedBy?: string;
  /** Reuse an existing execution id — `recoverai approve` resumes a pending execution rather than starting a new one. */
  readonly executionId?: string;
}

/**
 * Everything the Recovery Agent is allowed to act on for one transaction:
 * the already-produced, already-validated `Diagnosis` and `StrategyDecision`
 * plus the minimal transaction facts needed to build and simulate an
 * execution plan. Strategy Selection sits strictly upstream — the Recovery
 * Agent never re-derives a strategy, it only executes (in simulation) the
 * one it's given, after re-validating it against the deterministic
 * execution policy.
 */
export interface RecoveryExecutionRequest {
  readonly transactionId: TransactionId;
  readonly amount: Money;
  readonly paymentMethod: PaymentMethod;
  readonly attemptCount: number;
  readonly diagnosis: Diagnosis;
  readonly strategyDecision: StrategyDecision;
  /** The deterministic risk-scoring projection of what could be recovered — becomes `recoveredAmount` on a simulated success, per Task 8. Never a claim of actual recovered revenue. */
  readonly expectedRecoveryAmount: Money;
  readonly hasSucceededWithAlternateMethod?: boolean;
  readonly executionContext: RecoveryExecutionContext;
}
