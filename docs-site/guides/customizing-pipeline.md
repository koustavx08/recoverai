---
title: Customizing the Pipeline
description: Change the rules, swap an agent, or add a provider
---

# Customizing the Pipeline

Some behavior can be changed with configuration alone. Anything deeper means changing code in a checkout of the repository: the `@recoverai/*` packages are private workspace packages, not published to npm.

After any code change, rebuild and check it:

```bash
pnpm build && pnpm test
pnpm evaluate:pipeline   # see Running Evaluations
```

## Without code

| To change | Do this |
| --- | --- |
| Use Claude for diagnosis and strategy | Set `AI_API_KEY` and `AI_MODEL` ([Environment Variables](/cli/env-vars)). Without them, both stages use their deterministic fallback. |
| Make simulations reproducible | Pass `--seed` ([Reproducible Seeds](/cli/seeds)) |
| Execute recoveries for real | Configure Razorpay and/or SMTP and use `recover --live` ([Live Recovery](/cli/live-recovery)) |

## Change the rules

The deterministic rules are plain constants and tables. Edit them, rebuild, and both the CLI and the dashboard pick them up.

| Rule | Where |
| --- | --- |
| Retries before Detection blocks a transaction (`DETECTION_RETRY_CAP`, 3) | `packages/agents/src/detection/deterministic-detection.ts` |
| Attempts that count as a repeated failure (`REPEATED_FAILURE_ATTEMPT_THRESHOLD`, 3) | `packages/agents/src/diagnosis/facts.ts` |
| Which strategies are allowed for each diagnosis, in order of preference (`STRATEGY_POLICY_BY_CATEGORY`) | `packages/agents/src/strategy/policy.ts` |
| Which strategies need human approval (`STRATEGY_REQUIRES_HUMAN_APPROVAL`) | `packages/agents/src/strategy/policy.ts` |
| Recoverability below which only escalation is allowed (`LOW_RECOVERABILITY_FLOOR`, 15) | `packages/agents/src/strategy/policy.ts` |
| Attempts after which retry-based strategies are ruled out (`STRATEGY_MAX_RETRY_ATTEMPTS`, 3) | `packages/agents/src/strategy/policy.ts` |
| Attempts after which execution blocks retry actions (`RECOVERY_MAX_RETRY_ATTEMPTS`, 3) | `packages/agents/src/recovery/policy.ts` |
| Which action carries out each strategy | `packages/agents/src/recovery/action-mapping.ts` |
| Simulated success probabilities | `packages/agents/src/recovery/simulation-profile.ts` |
| Failure classification and risk scoring weights | `packages/analysis/src/classification/` and `packages/analysis/src/risk/` ([Risk Scoring](/architecture/risk-scoring)) |

For example, to stop `issuer_decline` from ever suggesting `wait_and_retry`:

```ts
// packages/agents/src/strategy/policy.ts, in STRATEGY_POLICY_BY_CATEGORY
issuer_decline: ["switch_payment_method", "manual_followup"],
```

The model can only choose from this list, so the change applies whether or not an LLM is configured.

`STRATEGY_REQUIRES_HUMAN_APPROVAL` is keyed by every strategy type, so TypeScript makes you decide approval explicitly for any new strategy. Turning approval off for a customer-facing strategy (`send_payment_link`, `manual_followup`, `offer_installments`) lets it run without a person checking it first.

## Replace an agent

`RecoveryPipeline` takes one implementation of each stage's interface, so any stage can be swapped without touching the others:

```ts
import {
  RecoveryPipeline,
  DeterministicDetectionAgent,
  DeterministicPrioritizationAgent,
  GroundedDiagnosisAgent,
  GroundedStrategyAgent,
  SimulatedRecoveryAgent,
  DeterministicVerificationAgent,
  type AgentContext,
  type DetectionAgent,
  type DetectionInput,
  type DetectionOutcome,
} from "@recoverai/agents";
import { RecoveryExecutionSimulator } from "@recoverai/integrations";

class MyDetectionAgent implements DetectionAgent {
  readonly id = "my-detection";
  async detect(input: DetectionInput, context: AgentContext): Promise<DetectionOutcome> {
    const startedAt = Date.now();
    // ...your rules...
    return { result, meta: { latencyMs: Date.now() - startedAt } };
  }
}

const pipeline = new RecoveryPipeline(
  {
    detection: new MyDetectionAgent(),
    prioritization: new DeterministicPrioritizationAgent(),
    diagnosis: new GroundedDiagnosisAgent({ provider }),
    strategy: new GroundedStrategyAgent({ provider }),
    recovery: new SimulatedRecoveryAgent({ simulationProvider: new RecoveryExecutionSimulator() }),
    verification: new DeterministicVerificationAgent(),
  },
  { logger },
);
```

The stage interfaces are in `packages/agents/src/agents/`. Each returns an outcome with its result plus metadata (at least `latencyMs`), which is written to the audit log. The pipeline validates nothing on your behalf, so return results that match the stage's Zod schema (`detectionResultSchema`, `diagnosisSchema`, …); `evaluate:pipeline` checks this.

The CLI and the dashboard each build their agents in one function. Change both:

- CLI: `buildPipelineAgents()` in `packages/cli/src/services/pipeline-context.ts`
- Dashboard: `buildPipelineAgents()` in `apps/web/lib/pipeline-runtime.ts`

Keep Recovery Execution behind the execution policy (`RecoveryExecutionPolicy.canExecute()`). It is the single gate that blocks `manual_review`, retries against non-retryable failures, and unapproved actions. See [Agent Architecture](/architecture/agents#recovery-execution-and-verification-implemented).

## Add an AI provider

Diagnosis and Strategy depend only on the `AIModelProvider` interface in `packages/integrations/src/ai/provider.ts`, so a different model vendor needs only a new implementation:

```ts
import type {
  AIModelProvider,
  StructuredGenerationRequest,
  StructuredGenerationResult,
} from "@recoverai/integrations";

export class MyProvider implements AIModelProvider {
  readonly name = "my-provider";

  async generateStructured<T>(
    request: StructuredGenerationRequest<T>,
  ): Promise<StructuredGenerationResult<T>> {
    // request.system, request.prompt: the instructions and evidence
    // request.schema: the Zod schema the answer must match
    const raw = await callYourModel(request);
    const data = request.schema.parse(raw); // never return unvalidated output
    return { data, model: "my-model", usage: {}, latencyMs: 0 };
  }
}
```

Validate with `request.schema` before returning, as `AnthropicProvider` does. Then return your provider from `resolveAIProvider()` in `packages/cli/src/services/pipeline-context.ts` and `resolveProvider()` in `apps/web/lib/pipeline-runtime.ts`.

The agents still check every answer: a response that cites evidence it wasn't given, or picks a strategy outside the allowed set, is rejected and the deterministic fallback runs instead.

## Add a live recovery provider

Live actions go through `RecoveryActionProvider` (`packages/integrations/src/interfaces/recovery-action-provider.ts`):

```ts
export interface RecoveryActionProvider {
  readonly name: string;
  execute(action: RecoveryAction): Promise<RecoveryResult>;
  verify(action: RecoveryAction): Promise<RecoveryResult>;
}
```

`execute` starts the action, and `verify` is what `recoverai check` calls later to ask whether the customer has paid. Register the provider under the action type it fulfils in `buildLiveProviders()` (`packages/cli/src/services/live-providers.ts`):

```ts
if (config.smtp) providers.notification_email = new SmtpEmailProvider(config.smtp);
providers.notification_sms = new MySmsProvider(/* ... */);
```

An action with no provider registered is blocked, never silently simulated. A live dispatch is recorded as `pending`; only a payment the provider confirms through `verify` is counted as recovered revenue.
