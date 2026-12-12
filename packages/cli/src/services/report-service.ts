import { z } from "zod";
import type { Logger, Money, RecoveryAction } from "@recoverai/core";
import { ingestFile, type NormalizedTransaction } from "@recoverai/analysis";
import { BatchRecoveryPipeline, RecoveryPipeline } from "@recoverai/agents";
import { createPrismaDatabase } from "@recoverai/database";
import {
  DEFAULT_PIPELINE_FILE,
  buildPipelineAgents,
  buildPipelineTransactionFacts,
  resolveAIProvider,
} from "./pipeline-context.js";
import { errorResult, type CommandResult } from "./types.js";

export const reportOptionsSchema = z.object({
  format: z.enum(["table", "json"]).optional().default("table"),
  file: z.string().optional(),
});
export type ReportOptions = z.infer<typeof reportOptionsSchema>;

/** Provider-confirmed outcomes of live recovery actions — real money, unlike every simulated figure. */
export interface LiveRecoveryMetrics {
  /** Live actions a real provider actually dispatched (has a providerReference). */
  readonly dispatched: number;
  readonly awaitingApproval: number;
  /** Dispatched, not yet confirmed paid. */
  readonly awaitingCustomer: number;
  /** Confirmed paid by the provider (`recoverai check`). */
  readonly confirmed: number;
  readonly failed: number;
  readonly confirmedRecoveredAmount: Money;
  /** confirmed / dispatched, as a percentage; 0 when nothing was dispatched. */
  readonly confirmationRate: number;
}

export function computeLiveRecoveryMetrics(actions: readonly RecoveryAction[], currency: string): LiveRecoveryMetrics {
  const live = actions.filter((a) => a.metadata?.simulationMode === false);
  const dispatched = live.filter((a) => typeof a.metadata?.providerReference === "string");
  const confirmed = dispatched.filter((a) => a.status === "succeeded");
  const recovered = confirmed.reduce((sum, a) => {
    const amount = a.metadata?.recoveredAmount;
    return sum + (typeof amount === "number" ? amount : 0);
  }, 0);
  return {
    dispatched: dispatched.length,
    awaitingApproval: live.filter((a) => a.status === "pending" && a.metadata?.awaitingApproval === true).length,
    awaitingCustomer: dispatched.filter((a) => a.status === "pending").length,
    confirmed: confirmed.length,
    failed: live.filter((a) => a.status === "failed").length,
    confirmedRecoveredAmount: { amount: recovered, currency },
    confirmationRate: dispatched.length === 0 ? 0 : (confirmed.length / dispatched.length) * 100,
  };
}

/**
 * Generates a merchant-facing revenue recovery report: runs the real,
 * complete `RecoveryPipeline` (detection through verification) over every
 * transaction in the given (or bundled sample) dataset via
 * `BatchRecoveryPipeline`, and reports the resulting `PortfolioMetrics` —
 * revenue at risk, SIMULATED recovered amount, recovery rate, and
 * stage-by-stage breakdowns. Every figure is computed from an actual
 * pipeline run against real ingested data; nothing is fabricated.
 */
export async function runReport(options: ReportOptions, logger: Logger): Promise<CommandResult> {
  logger.log("debug", "report service invoked", { format: options.format, file: options.file });

  const filePath = options.file ?? DEFAULT_PIPELINE_FILE;
  const provider = resolveAIProvider();
  const db = createPrismaDatabase();

  let transactions: readonly NormalizedTransaction[];
  try {
    ({ transactions } = await ingestFile({ filePath, repository: db.transactions }));
  } catch (error) {
    return errorResult("report", error instanceof Error ? error.message : String(error));
  }

  if (transactions.length === 0) {
    return errorResult("report", `No valid transactions were found in "${filePath}" — nothing to report on.`);
  }

  const agents = buildPipelineAgents(provider);
  const pipeline = new RecoveryPipeline(agents, { logger });
  const factsList = transactions.map((t) => buildPipelineTransactionFacts(t, transactions));
  const batchPipeline = new BatchRecoveryPipeline(pipeline);
  const batch = await batchPipeline.run(factsList);

  // ponytail: one query per transaction — fine at CLI/report scale; add a bulk repository query if reports get slow.
  const actions = (await Promise.all(transactions.map((t) => db.recoveryActions.findByTransaction(t.id)))).flat();
  const live = computeLiveRecoveryMetrics(actions, batch.metrics.revenueAtRisk.currency);

  logger.log("info", "report generated", {
    file: filePath,
    total: batch.total,
    format: options.format,
  });

  return { status: "reported", command: "report", file: filePath, batch, live, format: options.format };
}
