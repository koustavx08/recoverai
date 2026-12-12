import type { NormalizedTransaction } from "@recoverai/analysis";
import type { PipelineResult } from "@recoverai/agents";
import type { Money } from "@recoverai/core";
import { humanize } from "./humanize";
import { DIAGNOSIS_LABELS, RECOVERABILITY_LABELS, STRATEGY_LABELS } from "./labels";

/**
 * The one place a pipeline run becomes a decision. Every page that shows a
 * decision, a count, or a rupee total by decision reads it from here, so the
 * same payment has the same decision and the same number everywhere.
 *
 * - act: planned and carried out automatically (simulated recovery ran).
 * - wait: a plan is ready but a person must approve it first.
 * - block: RecoverAI refuses: not retryable, tried enough, or no action worth taking.
 * - escalate: too unclear for automation; sent to manual review.
 * - skip: nothing failed, nothing to do.
 */
export type Decision = "act" | "wait" | "block" | "escalate" | "skip";

export const DECISIONS_ON_THE_LINE = ["act", "wait", "block", "escalate"] as const;
export type LineDecision = (typeof DECISIONS_ON_THE_LINE)[number];

export interface DecisionMeta {
  readonly label: string;
  /** One line, merchant language, used in legends and tooltips. */
  readonly meaning: string;
}

export const DECISION_META: Readonly<Record<Decision, DecisionMeta>> = {
  act: { label: "Act", meaning: "Planned and carried out automatically." },
  wait: { label: "Wait", meaning: "Plan ready; a person must approve it first." },
  block: { label: "Block", meaning: "Not worth retrying, so RecoverAI refuses." },
  escalate: { label: "Escalate", meaning: "Too unclear for automation; sent to manual review." },
  skip: { label: "No action", meaning: "Nothing failed, so there is nothing to do." },
};

export function classifyDecision(result: PipelineResult): Decision {
  if (result.detection && !result.detection.result.detected) return "skip";
  if (result.strategy?.decision.strategy === "manual_review") return "escalate";

  const outcome = result.execution?.result.outcome;
  if (outcome === "success" || outcome === "failure") return "act";
  if (outcome === "pending") return "wait";
  if (result.status === "failed" && !result.execution) return "escalate";
  return "block";
}

/** The six stations, in order. */
export const STATIONS = [
  { key: "detection", label: "Detection" },
  { key: "prioritization", label: "Prioritization" },
  { key: "diagnosis", label: "Diagnosis" },
  { key: "strategy", label: "Strategy" },
  { key: "recovery", label: "Recovery" },
  { key: "verification", label: "Verification" },
] as const;

/** Station indexes, for readability. */
export const DETECTION = 0;
export const RECOVERY = 4;
export const VERIFICATION = 5;

/**
 * The station where this payment's decision was made — where both the
 * overview diagram and the journey line show it stopping:
 * - not failed, or refused at the detection gate: Detection;
 * - Wait, Escalate, or refused by the recovery policy: Recovery (the policy
 *   gate rules there; nothing is carried out);
 * - Act: Verification, after the attempt and its independent check.
 */
export function decidedAt(result: PipelineResult): number {
  const decision = classifyDecision(result);
  if (decision === "skip") return DETECTION;
  if (result.detection && !result.detection.result.actionable) return DETECTION;
  if (decision === "act") return result.verification ? VERIFICATION : RECOVERY;
  if (result.execution) return RECOVERY;
  return Math.max(DETECTION, lastStationIndex(result));
}

/** Index (0-5) of the last station this payment's run touched, or -1 if none ran. */
export function lastStationIndex(result: PipelineResult): number {
  const reached = [
    result.detection,
    result.prioritization,
    result.diagnosis,
    result.strategy,
    result.execution,
    result.verification,
  ].map(Boolean);
  return reached.lastIndexOf(true);
}

export interface DecidedPayment {
  readonly transaction: NormalizedTransaction;
  readonly result: PipelineResult;
  readonly decision: Decision;
  readonly stoppedAt: number;
}

export interface DecisionTotals {
  readonly count: number;
  readonly amount: Money;
}

export interface DecisionSummary {
  readonly payments: readonly DecidedPayment[];
  /** Payments that failed or were abandoned (everything but "skip"). */
  readonly atRisk: DecisionTotals;
  readonly byDecision: Readonly<Record<Decision, DecisionTotals>>;
  /** Sum of simulated recovered amounts (Act payments whose simulation succeeded). */
  readonly recoveredSimulated: Money;
  readonly verifiedCount: number;
  readonly checkedCount: number;
}

function money(amount: number, currency: string): Money {
  return { amount, currency };
}

export function summarizeDecisions(
  transactions: readonly NormalizedTransaction[],
  results: readonly PipelineResult[],
): DecisionSummary {
  const byId = new Map(transactions.map((t) => [t.id, t]));
  const currency = transactions[0]?.amount.currency ?? "INR";

  const payments: DecidedPayment[] = [];
  for (const result of results) {
    const transaction = byId.get(result.transactionId);
    if (!transaction) continue;
    payments.push({
      transaction,
      result,
      decision: classifyDecision(result),
      stoppedAt: decidedAt(result),
    });
  }

  const totals = (decision: Decision): DecisionTotals => {
    const matching = payments.filter((p) => p.decision === decision);
    return {
      count: matching.length,
      amount: money(matching.reduce((sum, p) => sum + p.transaction.amount.amount, 0), currency),
    };
  };

  const atRiskPayments = payments.filter((p) => p.decision !== "skip");
  const recovered = payments.reduce((sum, p) => {
    const execution = p.result.execution?.result;
    return execution?.outcome === "success" ? sum + execution.recoveredAmount.amount : sum;
  }, 0);
  const checked = payments.filter((p) => p.result.verification);

  return {
    payments,
    atRisk: {
      count: atRiskPayments.length,
      amount: money(atRiskPayments.reduce((sum, p) => sum + p.transaction.amount.amount, 0), currency),
    },
    byDecision: {
      act: totals("act"),
      wait: totals("wait"),
      block: totals("block"),
      escalate: totals("escalate"),
      skip: totals("skip"),
    },
    recoveredSimulated: money(recovered, currency),
    verifiedCount: checked.filter((p) => p.result.verification?.verification.verified).length,
    checkedCount: checked.length,
  };
}

/** A short, plain reason a payment ended where it did, built from structured fields, never raw agent text. */
export function decisionReason(result: PipelineResult): string {
  const decision = classifyDecision(result);
  const strategy = result.strategy?.decision.strategy;
  const diagnosis = result.diagnosis?.diagnosis;

  if (decision === "skip") return "The payment did not fail, so there is nothing to recover.";
  if (result.detection && !result.detection.result.actionable) return humanize(result.detection.result.reason);
  if (decision === "escalate") {
    return diagnosis && diagnosis.category !== "unknown" && diagnosis.category !== "insufficient_evidence"
      ? `Looks like ${DIAGNOSIS_LABELS[diagnosis.category].toLowerCase()}, but not clearly enough to automate, so a person reviews it.`
      : "The cause is unclear, so a person reviews it before anything is tried.";
  }
  if (decision === "wait" && strategy) {
    return `${STRATEGY_LABELS[strategy]}, but only once a person approves it.`;
  }
  const blockedReason = result.execution?.result.blockedReason;
  if (decision === "block" && blockedReason) return humanize(blockedReason);
  if (strategy && diagnosis) {
    return `${STRATEGY_LABELS[strategy]}: ${RECOVERABILITY_LABELS[diagnosis.recoverabilityAssessment].toLowerCase()}.`;
  }
  if (strategy) return `${STRATEGY_LABELS[strategy]}.`;
  return humanize(result.statusReason ?? "");
}
