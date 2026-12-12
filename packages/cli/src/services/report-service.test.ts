import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { brand, type Logger, type RecoveryAction } from "@recoverai/core";
import { computeLiveRecoveryMetrics, reportOptionsSchema, runReport } from "./report-service.js";

const noopLogger: Logger = { log: () => {} };

// Same reasoning as pipeline-service.test.ts: force the deterministic
// fallback path so this suite never risks a real AI network call.
const ORIGINAL_AI_API_KEY = process.env.AI_API_KEY;
const ORIGINAL_AI_MODEL = process.env.AI_MODEL;

beforeEach(() => {
  delete process.env.AI_API_KEY;
  delete process.env.AI_MODEL;
});

afterEach(() => {
  if (ORIGINAL_AI_API_KEY !== undefined) process.env.AI_API_KEY = ORIGINAL_AI_API_KEY;
  if (ORIGINAL_AI_MODEL !== undefined) process.env.AI_MODEL = ORIGINAL_AI_MODEL;
});

describe("reportOptionsSchema", () => {
  it("defaults format to table and allows file to be omitted", () => {
    const result = reportOptionsSchema.parse({});
    expect(result).toEqual({ format: "table" });
  });
});

describe("runReport", () => {
  it("aggregates real portfolio metrics from the bundled sample dataset", async () => {
    const result = await runReport({ format: "table" }, noopLogger);
    expect(result.status).toBe("reported");
    if (result.status !== "reported") throw new Error("unreachable");
    expect(result.batch.total).toBeGreaterThan(0);
    expect(result.batch.results).toHaveLength(result.batch.total);
    expect(result.batch.metrics.revenueAtRisk.amount).toBeGreaterThanOrEqual(0);
  });

  it("carries the requested format through to the result", async () => {
    const result = await runReport({ format: "json" }, noopLogger);
    if (result.status !== "reported") throw new Error("unreachable");
    expect(result.format).toBe("json");
  });

  it("returns an error for a nonexistent data file", async () => {
    const result = await runReport({ format: "table", file: "data/samples/does-not-exist.json" }, noopLogger);
    expect(result.status).toBe("error");
  });

  it("never reports a simulated recovered amount exceeding revenue at risk", async () => {
    const result = await runReport({ format: "table" }, noopLogger);
    if (result.status !== "reported") throw new Error("unreachable");
    const { metrics } = result.batch;
    expect(metrics.simulatedRecoveredAmount.amount).toBeLessThanOrEqual(metrics.revenueAtRisk.amount);
  });
});

describe("computeLiveRecoveryMetrics", () => {
  const action = (status: RecoveryAction["status"], metadata: RecoveryAction["metadata"]): RecoveryAction => ({
    id: brand("a"),
    transactionId: brand("t"),
    type: "payment_link",
    strategy: "send_payment_link",
    status,
    metadata,
  });

  it("counts only live actions and sums only provider-confirmed recoveries", () => {
    const metrics = computeLiveRecoveryMetrics(
      [
        action("succeeded", { simulationMode: true, recoveredAmount: 9_999 }),
        action("pending", { simulationMode: false, awaitingApproval: true }),
        action("pending", { simulationMode: false, providerReference: "p1" }),
        action("succeeded", { simulationMode: false, providerReference: "p2", recoveredAmount: 5_000 }),
        action("failed", { simulationMode: false, providerReference: null }),
      ],
      "INR",
    );
    expect(metrics).toEqual({
      dispatched: 2,
      awaitingApproval: 1,
      awaitingCustomer: 1,
      confirmed: 1,
      failed: 1,
      confirmedRecoveredAmount: { amount: 5_000, currency: "INR" },
      confirmationRate: 50,
    });
  });
});
