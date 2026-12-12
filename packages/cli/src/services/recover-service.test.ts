import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { brand, type Logger, type RecoveryAction, type RecoveryResult } from "@recoverai/core";
import type { RecoveryActionProvider } from "@recoverai/integrations";
import { createPrismaDatabase } from "@recoverai/database";
import { recoverOptionsSchema, runApprove, runCheck, runRecover } from "./recover-service.js";

const noopLogger: Logger = { log: () => {} };

// runRecover() -> buildStrategyContext() -> loadConfig() reads real
// process.env — force "no AI credentials configured" so this suite always
// exercises the deterministic path and never risks a real network call.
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

describe("recoverOptionsSchema", () => {
  it("requires a transaction id", () => {
    expect(() => recoverOptionsSchema.parse({})).toThrow();
  });

  it("defaults json and live to false and allows file/seed to be omitted", () => {
    const result = recoverOptionsSchema.parse({ transaction: "txn_00002" });
    expect(result).toEqual({ transaction: "txn_00002", json: false, live: false });
  });

  it("rejects a malformed --email", () => {
    expect(() => recoverOptionsSchema.parse({ transaction: "txn_00002", email: "not-an-email" })).toThrow();
  });
});

describe("runRecover", () => {
  it("refuses --live when no real provider is configured", async () => {
    const result = await runRecover({ transaction: "txn_00002", json: false, live: true }, noopLogger, {});
    expect(result.status).toBe("error");
    if (result.status !== "error") throw new Error("unreachable");
    expect(result.message).toMatch(/RAZORPAY_KEY_ID/);
  });

  it("returns an error for a transaction id that doesn't exist in the dataset", async () => {
    const result = await runRecover(
      { transaction: "txn_does_not_exist", json: false, live: false },
      noopLogger,
    );
    expect(result.status).toBe("error");
  });

  it("returns an error for a nonexistent data file", async () => {
    const result = await runRecover(
      { transaction: "txn_00002", file: "data/samples/does-not-exist.json", json: false, live: false },
      noopLogger,
    );
    expect(result.status).toBe("error");
  });

  it("runs a full simulated recovery deterministically without AI credentials", async () => {
    const result = await runRecover({ transaction: "txn_00002", json: false, live: false }, noopLogger);
    expect(result.status).toBe("recovered");
    if (result.status !== "recovered") throw new Error("unreachable");
    expect(result.execution.transactionId).toBe("txn_00002");
    expect(result.execution.simulationMode).toBe(true);
    expect(["success", "failure", "pending", "blocked", "not_executed"]).toContain(result.execution.outcome);
    expect(result.verification.verified).toBe(true);
  });

  it("never produces a non-zero recoveredAmount unless the outcome is success", async () => {
    const result = await runRecover({ transaction: "txn_00009", json: false, live: false }, noopLogger);
    if (result.status !== "recovered") throw new Error("unreachable");
    if (result.execution.outcome !== "success") {
      expect(result.execution.recoveredAmount.amount).toBe(0);
    }
  });

  it("carries the json flag through to the result", async () => {
    const result = await runRecover({ transaction: "txn_00002", json: true, live: false }, noopLogger);
    if (result.status !== "recovered") throw new Error("unreachable");
    expect(result.json).toBe(true);
  });

  it("is deterministic given the same seed across repeated runs", async () => {
    const a = await runRecover(
      { transaction: "txn_00002", json: false, live: false, seed: "fixed-test-seed" },
      noopLogger,
    );
    const b = await runRecover(
      { transaction: "txn_00002", json: false, live: false, seed: "fixed-test-seed" },
      noopLogger,
    );
    if (a.status !== "recovered" || b.status !== "recovered") throw new Error("unreachable");
    expect(a.execution.outcome).toBe(b.execution.outcome);
    expect(a.execution.recoveredAmount).toEqual(b.execution.recoveredAmount);
  });
});

class StubPaymentLinkProvider implements RecoveryActionProvider {
  readonly name = "stub-razorpay";
  readonly executed: RecoveryAction[] = [];
  paid = false;

  async execute(action: RecoveryAction): Promise<RecoveryResult> {
    this.executed.push(action);
    return { actionId: action.id, transactionId: action.transactionId, succeeded: false, providerReference: "plink_test" };
  }

  async verify(action: RecoveryAction): Promise<RecoveryResult> {
    return {
      actionId: action.id,
      transactionId: action.transactionId,
      succeeded: this.paid,
      providerReference: "plink_test",
      recoveredAmount: this.paid ? { amount: 1_000, currency: "INR" } : undefined,
      notes: this.paid ? "paid" : "created",
    };
  }
}

describe("live recovery, approval and check", () => {
  // txn_00007: deterministic strategy is send_payment_link, which requires human approval.
  it("holds a live approval-gated action, executes it on approve, and marks it succeeded only once the provider confirms payment", async () => {
    const provider = new StubPaymentLinkProvider();
    const providers = { payment_link: provider };

    const requested = await runRecover({ transaction: "txn_00007", json: false, live: true }, noopLogger, providers);
    if (requested.status !== "recovered") throw new Error(`unexpected ${requested.status}`);
    expect(requested.execution.simulationMode).toBe(false);
    expect(requested.execution.outcome).toBe("pending");
    expect(requested.execution.metadata.awaitingApproval).toBe(true);
    expect(provider.executed).toHaveLength(0);

    const actionId = requested.execution.executionId;
    const approved = await runApprove({ action: actionId, approver: "tester", json: false }, noopLogger, providers);
    if (approved.status !== "recovered") throw new Error(`unexpected ${approved.status}`);
    expect(provider.executed).toHaveLength(1);
    expect(approved.execution.executionId).toBe(actionId);
    expect(approved.execution.metadata.providerReference).toBe("plink_test");
    expect(approved.verification.verified).toBe(true);

    const again = await runApprove({ action: actionId, approver: "tester", json: false }, noopLogger, providers);
    expect(again.status).toBe("error");

    const unpaid = await runCheck({ action: actionId }, noopLogger, providers);
    expect(unpaid).toMatchObject({ status: "ok" });
    if (unpaid.status !== "ok") throw new Error("unreachable");
    expect(unpaid.message).toMatch(/Still pending/);

    provider.paid = true;
    const paid = await runCheck({ action: actionId }, noopLogger, providers);
    if (paid.status !== "ok") throw new Error(`unexpected ${paid.status}`);
    expect(paid.message).toMatch(/Recovered/);

    const stored = await createPrismaDatabase().recoveryActions.findById(brand(actionId));
    expect(stored?.status).toBe("succeeded");
    expect(stored?.metadata?.recoveredAmount).toBe(1_000);
  });

  it("approves a simulated approval-gated action into a simulated outcome", async () => {
    const requested = await runRecover({ transaction: "txn_00003", json: false, live: false }, noopLogger);
    if (requested.status !== "recovered") throw new Error(`unexpected ${requested.status}`);
    expect(requested.execution.outcome).toBe("pending");

    const approved = await runApprove(
      { action: requested.execution.executionId, approver: "tester", json: false },
      noopLogger,
    );
    if (approved.status !== "recovered") throw new Error(`unexpected ${approved.status}`);
    expect(approved.execution.simulationMode).toBe(true);
    expect(["success", "failure"]).toContain(approved.execution.outcome);
  });

  it("refuses to check an action that never reached a live provider", async () => {
    const requested = await runRecover({ transaction: "txn_00002", json: false, live: false }, noopLogger);
    if (requested.status !== "recovered") throw new Error("unreachable");
    const result = await runCheck({ action: requested.execution.executionId }, noopLogger, {});
    expect(result.status).toBe("error");
  });

  it("returns an error approving an unknown action", async () => {
    const result = await runApprove({ action: "no_such_action", json: false }, noopLogger, {});
    expect(result.status).toBe("error");
  });
});
