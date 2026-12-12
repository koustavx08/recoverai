import { describe, expect, it } from "vitest";
import { brand, type Logger } from "@recoverai/core";
import type { RecoveryAction, RecoveryResult } from "@recoverai/core";
import type { RecoveryActionProvider } from "@recoverai/integrations";
import type { Diagnosis } from "../diagnosis/schema.js";
import type { StrategyDecision } from "../strategy/schema.js";
import { LiveRecoveryAgent } from "./live-recovery-agent.js";
import type { RecoveryExecutionRequest } from "./types.js";

const noopLogger: Logger = { log: () => {} };

const DIAGNOSIS: Diagnosis = {
  transactionId: "txn_00500",
  category: "issuer_decline",
  confidence: 0.6,
  evidence: [
    {
      id: "evidence-failure-code",
      type: "transaction",
      source: "deterministic_engine:failure_classifier",
      fact: "test",
      relevance: "test",
      weight: 0.9,
    },
  ],
  recoverabilityAssessment: "LIKELY_RECOVERABLE",
  retryRecommendation: { recommended: true, maxAttempts: 2, reasoning: "test" },
  interventionEligibility: ["ALTERNATE_PAYMENT_METHOD"],
  explanation: "test",
  limitations: [],
  metadata: {
    mode: "deterministic",
    provider: null,
    model: null,
    agentVersion: "diagnosis-agent@1",
    generatedAt: "2026-01-01T00:00:00.000Z",
    fallbackUsed: true,
  },
};

function strategyDecision(overrides: Partial<StrategyDecision> = {}): StrategyDecision {
  return {
    transactionId: "txn_00500",
    strategy: "send_payment_link",
    confidence: 0.6,
    rationale: "test",
    supportingEvidence: DIAGNOSIS.evidence,
    expectedOutcome: "test",
    constraints: [],
    requiresHumanApproval: false,
    limitations: [],
    metadata: {
      mode: "deterministic",
      provider: null,
      model: null,
      agentVersion: "strategy-agent@1",
      generatedAt: "2026-01-01T00:00:00.000Z",
      fallbackUsed: true,
    },
    ...overrides,
  };
}

function request(
  overrides: Partial<RecoveryExecutionRequest> = {},
): RecoveryExecutionRequest {
  return {
    transactionId: brand("txn_00500"),
    amount: { amount: 25_000, currency: "INR" },
    paymentMethod: "card",
    attemptCount: 1,
    diagnosis: DIAGNOSIS,
    strategyDecision: strategyDecision(),
    expectedRecoveryAmount: { amount: 15_000, currency: "INR" },
    executionContext: { simulationMode: false },
    ...overrides,
  };
}

class StubActionProvider implements RecoveryActionProvider {
  readonly name = "stub-provider";
  readonly executed: RecoveryAction[] = [];
  constructor(private readonly behavior: "dispatch" | "reject" | "throw") {}

  async execute(action: RecoveryAction): Promise<RecoveryResult> {
    this.executed.push(action);
    if (this.behavior === "throw")
      throw new Error("upstream down, api_key=abcdef123456789");
    return {
      actionId: action.id,
      transactionId: action.transactionId,
      succeeded: false,
      providerReference: this.behavior === "dispatch" ? "ref_1" : undefined,
      notes: this.behavior,
    };
  }

  async verify(): Promise<RecoveryResult> {
    throw new Error("unused");
  }
}

function agent(provider: StubActionProvider) {
  return new LiveRecoveryAgent({
    providers: { payment_link: provider },
    actionMetadata: { recipientEmail: "c@example.com" },
  });
}

describe("LiveRecoveryAgent", () => {
  it("dispatches through the real provider and resolves pending (awaiting the customer), never success", async () => {
    const provider = new StubActionProvider("dispatch");
    const { result, meta } = await agent(provider).executeRecovery(request(), {
      logger: noopLogger,
    });

    expect(result.outcome).toBe("pending");
    expect(result.simulationMode).toBe(false);
    expect(meta.simulationMode).toBe(false);
    expect(result.recoveredAmount.amount).toBe(0);
    expect(result.metadata).toMatchObject({
      provider: "stub-provider",
      providerReference: "ref_1",
    });
    expect(provider.executed[0]?.metadata).toMatchObject({
      amount: 25_000,
      currency: "INR",
      recipientEmail: "c@example.com",
    });
    // Per-run inputs (customer contact) go to the provider, not into the persisted result.
    expect(JSON.stringify(result)).not.toContain("c@example.com");
  });

  it("is a failure when the provider dispatched nothing", async () => {
    const { result } = await agent(new StubActionProvider("reject")).executeRecovery(
      request(),
      { logger: noopLogger },
    );
    expect(result.outcome).toBe("failure");
  });

  it("is a failure with a redacted error when the provider throws", async () => {
    const { result } = await agent(new StubActionProvider("throw")).executeRecovery(
      request(),
      { logger: noopLogger },
    );
    expect(result.outcome).toBe("failure");
    expect(String(result.metadata.error)).toContain("[REDACTED]");
    expect(String(result.metadata.error)).not.toContain("abcdef123456789");
  });

  it("blocks an action with no configured provider", async () => {
    const live = new LiveRecoveryAgent({ providers: {} });
    const { result } = await live.executeRecovery(request(), { logger: noopLogger });
    expect(result.outcome).toBe("blocked");
    expect(result.blockedReason).toMatch(/No live provider/);
  });

  it("leaves an approval-required strategy pending without calling the provider, until approved", async () => {
    const provider = new StubActionProvider("dispatch");
    const gated = request({
      strategyDecision: strategyDecision({ requiresHumanApproval: true }),
    });

    const before = await agent(provider).executeRecovery(gated, { logger: noopLogger });
    expect(before.result.outcome).toBe("pending");
    expect(before.result.metadata.awaitingApproval).toBe(true);
    expect(provider.executed).toHaveLength(0);

    const approved = await agent(provider).executeRecovery(
      {
        ...gated,
        executionContext: {
          simulationMode: false,
          approvedBy: "ops",
          executionId: before.result.executionId,
        },
      },
      { logger: noopLogger },
    );
    expect(provider.executed).toHaveLength(1);
    expect(approved.result.executionId).toBe(before.result.executionId);
    expect(approved.result.metadata.providerReference).toBe("ref_1");
  });

  it("refuses a simulation request", async () => {
    await expect(
      agent(new StubActionProvider("dispatch")).executeRecovery(
        request({ executionContext: { simulationMode: true } }),
        {
          logger: noopLogger,
        },
      ),
    ).rejects.toThrow(/only runs live/);
  });
});
