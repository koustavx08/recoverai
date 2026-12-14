---
title: Security Model
description: Trust boundaries, guarantees and known limitations
---

# Security and architecture review

This document is the result of an adversarial code review of RecoverAI's
safety boundaries — not a compliance claim. It describes what was
checked, what was found, what was fixed, and what remains a known
limitation. Every claim below was verified by reading the actual
implementation (and, where noted, by running or adding a test) — this is
not a restatement of design intent from the other docs.

**This is not a certification.** RecoverAI is a hackathon-stage
project, simulated by default, whose live path has not yet run against a
real account. Nothing here should be read as "audited,"
"penetration-tested," or "production-hardened."

## Trust boundaries

```text
Untrusted / external           Trusted / internal
─────────────────────          ──────────────────────────────
Anthropic API response    -->  AIModelProvider.generateStructured()
                                  -> Zod schema (bounded enums only)
                                  -> validateLlmDiagnosisResponse /
                                     validateLlmStrategyResponse
                                     (evidence grounding + policy check)
                                  -> discarded entirely on any failure,
                                     replaced by a deterministic result

CLI flags / JSON-RPC-ish      -->  Zod option schemas per command
  CLI options                      (pipelineRunOptionsSchema, etc.)

Web route params (searchParams,-->  Whitelist checks against bounded
  dynamic [transactionId])         enums (isTransactionStatus) or plain
                                    string-equality lookups — never
                                    interpolated into a query, path, or
                                    eval'd

Ingested transaction JSON/CSV -->  parseJsonRecords/parseCsvRecords
  (a merchant's own file)          (structural checks only) -> Zod
                                    record schema -> NormalizedTransaction
```

The only genuinely external, adversarial-in-principle input in this
codebase is the AI provider's response. Everything else (CLI flags,
web route params, ingested files) is supplied by the same person
operating the tool — the review still checks it (malformed input should
fail cleanly, not corrupt state), but it is not a privilege-escalation
boundary the way the AI response is.

## AI boundaries

Verified in `packages/agents/src/diagnosis/validation.ts` and
`strategy/validation.ts`:

- **Evidence grounding**: an LLM response citing an evidence id that
  doesn't exist in the bundle it was given is rejected outright — the
  agent falls back deterministically rather than trusting a partially-
  grounded response.
- **Transaction identity**: a response whose `transactionId` doesn't
  match the request is rejected (`grounded-diagnosis-agent.ts`,
  `grounded-strategy-agent.ts`).
- **Bounded categories/strategies**: `DiagnosisCategory` and
  `RecoveryStrategyType` are closed Zod enums — the SDK call itself
  (`AnthropicProvider.generateStructured`) forces the model to answer
  through exactly one tool call matching that schema
  (`tool_choice: { type: "tool" }`); a response that doesn't parse
  throws before it ever reaches the agent's own validation.
- **Policy-approved strategy, not just enum-valid**: `strategy/
  validation.ts` additionally checks the chosen strategy against
  `allowedStrategies` — the *narrowed, per-transaction* candidate set
  `buildStrategyPolicyContext` computed *before* the model was ever
  called. A syntactically valid strategy the policy already excluded
  (e.g. `auto_retry`-mapped strategies once retryable is false or the
  attempt cap is reached) is rejected exactly like an unknown one.
- **`requiresHumanApproval` is never taken from the model.** Both
  `deterministic-strategy.ts` and `grounded-strategy-agent.ts` compute it
  via `requiresHumanApproval(chosenStrategy)` — a fixed lookup table
  (`STRATEGY_REQUIRES_HUMAN_APPROVAL`) keyed by the enum, independent of
  anything the LLM said.
- **On any failure — a provider error, a non-parsing response, a failed
  validation check — the agent falls back to a fully deterministic
  result and marks `metadata.mode: "deterministic"`, `fallbackUsed:
  true`.** It never partially trusts or repairs a bad LLM response.
- **Confirmed by test**: `grounded-diagnosis-agent.test.ts` and
  `grounded-strategy-agent.test.ts` both exercise the rejection paths
  (unknown evidence id, mismatched transaction id, policy-excluded
  strategy) and assert the fallback fires.

## Execution boundaries

Verified in `packages/agents/src/recovery/policy.ts`,
`action-mapping.ts`, `simulated-recovery-agent.ts`:

- **`RecoveryExecutionPolicy.canExecute()` is the only place execution is
  gated**, and `mapStrategyToAction` is the only place a strategy becomes
  an action. Both were confirmed to be called from exactly one call site
  each (`SimulatedRecoveryAgent.executeRecovery` and `canExecute`
  respectively) — nothing else in `packages/agents`, `packages/cli`, or
  `apps/web` constructs a `RecoveryExecutionResult` or calls
  `mapStrategyToAction` directly.
- **The strategy→action map is `Record<RecoveryStrategyType,
  RecoveryActionType>`** — TypeScript forces every strategy the core enum
  ever grows to get an explicit action, so there is no code path where an
  unmapped strategy silently reaches execution with an undefined or
  guessed action.
- **`manual_review` is always blocked** (`canExecute` returns
  `allowed: false` immediately) — it is a decision to defer to a human,
  never something the simulator can execute a plan for.
- **Retry limits are enforced independently at three layers**, not one:
  `DeterministicDetectionAgent` (`DETECTION_RETRY_CAP = 3`, blocks
  actionability outright), `buildStrategyPolicyContext`
  (`STRATEGY_MAX_RETRY_ATTEMPTS = 3`, excludes retry-based candidates
  before the model sees them), and `canExecute`
  (`RECOVERY_MAX_RETRY_ATTEMPTS = 3`, blocks a retry-based action at
  execution time regardless of what Strategy chose). All three read the
  same cap and the same attempt count; none defers to another layer
  having already checked it. A caller would have to defeat all three
  independently to get an over-the-limit retry executed.
- **Non-retryable failures cannot be retried**, checked at the same three
  layers (Detection's `retryable` flag, Strategy policy's exclusion of
  `RETRY_BASED_STRATEGIES` when `!input.retryable`, and `canExecute`'s
  own `diagnosis.category === "non_retryable" || !retryRecommendation.
  recommended` check).
- **A strategy that `requiresHumanApproval` resolves to `pending` until a
  person approves it.** The only way out of `pending` is `recoverai
  approve <executionId>`, which (1) accepts only an action still marked
  `awaitingApproval`, so it can't be approved twice; (2) re-runs the whole
  pipeline and refuses if the strategy is no longer the one requested;
  (3) appends a `recovery_approved` audit event naming the approver before
  anything runs; and (4) sends the request back through `canExecute()`
  with `approvedBy` set — approval clears only the pending gate, never the
  `manual_review`, non-retryable or retry-limit blocks.

## Simulation and live-execution guarantees

- **Simulation is the default, and the pipeline can't go live.**
  `RecoveryPipeline.toRecoveryExecutionRequest` hardcodes
  `simulationMode: true` and `PipelineTransactionFacts` has no live field,
  so `pipeline run`, `report`'s portfolio figures, `agent --stage
  recovery_execution` and the dashboard can only build simulated
  requests. `SimulatedRecoveryAgent` blocks any live request handed to it
  rather than simulating it.
- **Only an explicit operator command goes live.** `recoverai recover
  --live` (and `approve` of an action requested that way) is the only
  place a request is built with `simulationMode: false`, and only
  `LiveRecoveryAgent` executes one. It refuses to start without real
  credentials (`RAZORPAY_*` and/or `SMTP_*`) and blocks any action with no
  configured provider rather than falling back to simulation.
- **The same policy gate runs first, plus one live-only rule.**
  `canExecute()` applies every block it applies to simulations, and also
  blocks a live `auto_retry` outright: charging without the customer needs
  a saved payment token RecoverAI never stores.
- **Money is never "recovered" at execution time.** A live dispatch (a
  Razorpay payment link, an accepted email) resolves to `pending` with
  the provider's `providerReference`; a provider that dispatched nothing,
  or threw, is a `failure` (the error message redacted via
  `redactSecrets`). Only `recoverai check` marks an action `succeeded`,
  and only when the provider itself reports payment and that result
  passes verification.
- **Customer contact details aren't persisted.** `--email` goes to the
  provider for that one call (`LiveRecoveryAgent.actionMetadata`) and is
  never written into the execution result, the `RecoveryAction` or the
  audit trail.
- **`RecoveryExecutionSimulator.simulate()` takes only `{seed,
  probabilityOfSuccess, amount}`** — pure, seeded computation with no
  network access. No LLM output ever reaches a provider call: the action
  comes from the fixed strategy→action mapping, and the amount comes from
  the transaction itself.

## Verification independence

`verifyRecoveryExecution()` (`deterministic-verification.ts`) takes only
the `RecoveryExecutionResult` itself — no reference to whatever code
produced it — and checks every "impossible state" explicitly:
`executionId`/`transactionId` present, a live result naming its provider
(and a live success carrying the `providerReference` it was confirmed
against),
`recoveredAmount` consistent with `outcome` (zero unless `success`, and
strictly positive when `success`), and `blockedReason` present if and
only if `outcome === "blocked"`. This is exercised by 11 existing unit
tests, including adversarial ones (a "success" with zero amount, a
"blocked" with no reason, a `blockedReason` set on a non-blocked
outcome) — reviewed and found already correct; no gap identified here.

## Audit integrity and secret handling

- **The Anthropic API key is passed only to the SDK constructor**
  (`AnthropicProvider`) and never logged, stored in an `AuditEvent`, or
  included in any response object this codebase constructs.
- **Finding (fixed this review): AI provider error messages were stored
  verbatim.** When `GroundedDiagnosisAgent`/`GroundedStrategyAgent` catch
  a provider error, the raw `Error.message` became the audit-persisted
  `fallbackReason` (and was rendered on the diagnosis dashboard page) —
  a string that originates from a third-party SDK, not this codebase,
  which offers no contractual guarantee it never echoes request details.
  Fixed by adding `packages/agents/src/security/redact-secrets.ts` and
  applying it in both agents' catch blocks before the message is logged
  or stored. It targets credential-shaped substrings specifically
  (`sk-ant-…`, generic `sk-…` keys, `Bearer …` tokens) — deliberately
  **not** a broad "redact anything long" pattern, since that would also
  strip legitimate transaction ids/UUIDs from the very reason a human is
  reading it to debug. Covered by 5 new unit tests
  (`redact-secrets.test.ts`), including two confirming legitimate ids are
  left alone.
- **The audit log is a hash chain.** Each `AuditEvent` row carries `seq`,
  `prevHash` and `hash` (sha256 over the previous hash, its `seq` and
  every stored field), appended inside a transaction with `seq` unique so
  concurrent writers can't fork the chain. `verifyAuditChain()` /
  `recoverai audit verify` recomputes it and reports the first edited,
  deleted or inserted event. Limits: an attacker with database write
  access can still delete the *newest* events (or rewrite the whole chain)
  undetected unless the head hash `audit verify` prints was recorded
  somewhere else; events written before the chain existed are reported as
  legacy and aren't covered; no retention/rotation policy exists.
- **Audit event data fields are always flat primitives**
  (`Metadata = Record<string, string | number | boolean | null>`) — there
  is no code path that stores a nested object, a raw error object, or an
  arbitrary blob into an `AuditEvent.data` field.

## CLI safety

- `recoverai recover --live` checks for provider credentials *before*
  any ingestion or agent work runs, and exits non-zero with a clear
  message if there are none — never silently downgraded to simulation.
- `recoverai pipeline run` has no `--live` flag at all.
- `recoverai user add`/`reset-password` generate a random password, print
  it once and store only its bcrypt hash; both are audited.
- Every command's options are parsed through a Zod schema
  (`pipelineRunOptionsSchema`, `RecoverOptions`, etc.) before use — a
  malformed flag value fails validation rather than reaching business
  logic with an unexpected shape.
- `packages/cli/src/index.ts`'s `main()` special-cases `CliValidationError`
  (a clean, always-shown message) and now also catches every other
  unexpected exception, printing one clean `Unexpected error: <message>`
  line instead of a raw Node stack trace — the full stack is still
  available via `DEBUG=1`, just opt-in rather than always dumped at the
  operator. This was a robustness gap (bad operator experience on an
  unexpected bug), not a privilege or information-disclosure issue, since
  this is a local CLI the operator runs against their own machine/files.

## API input validation (web)

- `/transactions?status=` is checked against a fixed whitelist
  (`isTransactionStatus`) before being used to filter — an arbitrary
  string in the query param is simply ignored (falls back to "all"), never
  interpolated into anything.
- `/dashboard/diagnosis/[transactionId]` looks the id up via plain
  string equality against the ingested dataset (`transactions.find(t =>
  t.id === transactionId)`) — no path traversal, no query construction,
  and a miss renders the styled `not-found.tsx` rather than throwing.
- `JSON.parse` is used directly (no `eval`, no unsafe deserializer) in
  `parseJsonRecords` — a parse failure throws a clean, caught error;
  `JSON.parse` does not have a prototype-pollution risk on its own the
  way an object-merge utility would.

## Threat assumptions

This review assumes:

- The person running the CLI and the person viewing the dashboard are the
  merchant/operator themselves — not an untrusted third party. File paths
  passed to `--file` and JSON/CSV content ingested are trusted inputs
  from that operator, not attacker-controlled network input.
- The only input this system treats as genuinely adversarial is the AI
  provider's response — because a model's output is inherently
  unpredictable even when the provider itself is trusted infrastructure.
- The web dashboard (`apps/web`) now has a real authentication and
  per-merchant authorization layer (Auth.js v5, `middleware.ts`,
  `@recoverai/database`'s `UserRepository`) — every route requires a
  signed-in session, and every session is scoped to exactly one
  `merchantId`; see "Known limitations" below for what this does and
  does not cover. The CLI has no authentication layer at all — it
  assumes the person invoking it is the merchant/operator, matching the
  threat assumption above.

## Known limitations

- **Accounts are operator-provisioned, with no roles.** `apps/web` gates
  every route behind a login, scopes every data loader to the session's
  `merchantId`, locks an account for 15 minutes after 5 consecutive
  failed sign-ins (`apps/web/lib/auth-lockout.ts`), and audits sign-in,
  sign-in failure and sign-out. Logins are created and reset with
  `recoverai user add`/`reset-password`; in production the demo logins
  (`auth-seed.ts`) are only seeded if `DEMO_USER_PASSWORD` is set
  explicitly. Still missing: self-serve signup, invites and email-based
  password reset, and roles — every user of a merchant has the same
  (read-only) dashboard access. Nothing in the dashboard writes or
  approves anything today, so there's nothing a role would gate yet;
  approval is a CLI step.
- **The CSP is strict for scripts, not styles.** Every page request gets
  a fresh nonce (`auth.config.ts`'s `authorized` callback,
  `apps/web/lib/csp.ts`): `script-src 'self' 'nonce-…' 'strict-dynamic'`
  with no `'unsafe-inline'`, so injected inline script won't run.
  `style-src` keeps `'unsafe-inline'` for React `style` attributes — CSS
  can't execute code, but it can still be used for some data-exfiltration
  tricks. Every page renders dynamically so Next can stamp the nonce on
  its scripts. Requests the middleware doesn't match (static files,
  `/api/auth/*`, paths containing a dot) carry no CSP; none of them serve
  application HTML. Verified against a production `next build && next
  start`: all `<script>` tags on `/login` carry the response's nonce, and
  signed-in `/dashboard`, `/transactions`, `/recovery` and `/audit-log`
  render.
- **The audit chain detects edits, not a full rewrite.** See "Audit
  integrity" above: keep the head hash `recoverai audit verify` prints
  outside the database, or the newest events can be truncated (or the
  whole chain recomputed) undetected. Events written before the chain
  existed are legacy and aren't covered, and there's no
  retention/rotation policy. `/audit-log` shows these recorded events plus
  a per-view pipeline run that is computed, not stored (a GET never writes
  an audit record).
- **Live execution is untested against real accounts.** The Razorpay and
  SMTP providers are exercised with mocked network calls only; the first
  real run should be a small, watched one.
- **CLI unexpected-error handling now prints one clean line by
  default.** `packages/cli/src/index.ts`'s `main()` catches any error
  that isn't a `CliValidationError` and prints `Unexpected error: <
  message>` plus a hint to re-run with `DEBUG=1` for the full stack
  trace — the raw Node stack is still available, just opt-in, rather
  than always dumped at the operator. This is a UX fix only: it doesn't
  change which errors are thrown or suppress anything.
- **The redaction patterns in `redact-secrets.ts` are heuristic, not
  exhaustive — broadened, but still not a substitute for never letting a
  provider's raw error reach storage in the first place.** Beyond
  Anthropic/OpenAI/Stripe-style `sk-`/`sk_` keys and Bearer tokens, it now
  also covers AWS access key IDs, GitHub tokens, Slack tokens, JWTs, and
  any value explicitly labeled as an `api_key`/`secret`/`token`/
  `password`/`auth` in text (`key: "..."`, `token=...`). A differently
  shaped, unlabeled credential from a future provider could still slip
  through — this is defense in depth, not a guarantee.
- **This review is code-level, not operational.** It did not check
  deployment configuration, dependency supply-chain provenance (beyond
  what's described above), or infrastructure — because none of that
  exists yet for this project.

## What this review is not

It is not a claim that RecoverAI has undergone third-party penetration
testing, a formal audit, or any compliance certification. It is a
documented, code-verified pass over the specific safety boundaries this
project depends on — detection/prioritization gating, AI-output
validation, execution policy, simulation and live-execution guarantees, and
verification independence — performed and recorded so the reasoning
behind them is auditable by anyone reading this file, not just implied
by the code.
