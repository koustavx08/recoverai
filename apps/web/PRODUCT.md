# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: visitors to the public, read-only demo at recoverai-demo.vercel.app — hackathon judges, developers and prospective merchants who sign in with the shown demo login and have about a minute to understand what RecoverAI does and why its decisions can be trusted. Secondary: merchant operations people who check revenue at risk and drill into individual failed payments.

## Product Purpose

RecoverAI recovers revenue from failed and abandoned payments by deciding which ones are worth chasing, diagnosing why each failed, choosing a bounded recovery strategy, executing it and independently verifying the result. Success for the dashboard: a first-time visitor leaves believing that RecoverAI knows when *not* to act.

## Positioning

Restraint with receipts. Instead of retrying every failed charge, a six-stage pipeline (detection, prioritization, diagnosis, strategy, recovery, verification) acts on some payments, waits on some, blocks some and escalates some to a person — and every one of those decisions carries its evidence and is written to a hash-chained, tamper-evident audit log.

## Operating Context

- The dashboard is a read-only demo running on bundled sample data for two merchants: Aurora (retail) and Northwind (SaaS). Recovery outcomes shown there are simulated; live recovery exists only in the CLI (`recoverai recover --live`, `approve`, `check`).
- Pages: login, dashboard, transactions, diagnosis drill-down per transaction, recovery (portfolio pipeline run), demo scenarios (five curated cases), audit log.
- Currency is INR with Indian digit grouping; amounts are stored in paise.
- The demo database resets when the server instance restarts.

## Capabilities and Constraints

- Diagnosis and strategy are explainable rules first; an LLM (Anthropic) is used only when configured, and the public demo runs without one. Copy must say which source made each decision.
- "Simulated" is said once, clearly, in one consistent place — not repeated on every figure and page.
- Decision vocabulary: Act / Wait / Block / Escalate (plus Skip for payments that need nothing).
- Data loading, authentication, per-merchant isolation and the nonce-based CSP must not change in a visual pass.
- No approval, upload or live action happens in the dashboard.

## Brand Commitments

Name: RecoverAI. Voice: plain, merchant-facing language; no internal enum names, file paths or developer jargon in the UI.

## Evidence on Hand

Real pipeline output over the sample dataset (`data/samples/transactions.json`, `data/demo/scenarios.json`): failure classifications, risk and recoverability scores, diagnoses with weighted evidence, strategy decisions, simulated outcomes, verification results and audit events. No customers, testimonials, revenue claims or benchmarks exist; none may be invented.

## Product Principles

1. Lead with the decision, then the evidence, then the provenance.
2. Restraint is the product: showing what RecoverAI chose *not* to do is as important as what it did.
3. Honest by construction: every figure says whether it is projected, simulated or confirmed, once and without defensiveness.
4. Explainable before impressive: rules first, AI only where it actually ran, labelled as such.
5. One number, one meaning: the same quantity has the same value and name on every page.

## Accessibility & Inclusion

Text contrast at least 4.5:1 (including status badges); keyboard-operable navigation with visible focus; usable at 390px phone width.
