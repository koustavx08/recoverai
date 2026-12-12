import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DecisionTag } from "@/components/transit/decision";
import { JourneyLine } from "@/components/transit/journey-line";
import { loadPortfolioPipeline } from "@/lib/pipeline";
import { loadTransactionDiagnosis } from "@/lib/diagnosis";
import { DECISION_META, decisionReason, summarizeDecisions } from "@/lib/decisions";
import { formatMoney } from "@/lib/format";
import {
  ACTION_LABELS,
  DIAGNOSIS_LABELS,
  FAILURE_LABELS,
  INTERVENTION_LABELS,
  METHOD_LABELS,
  OUTCOME_LABELS,
  PRIORITY_LABELS,
  RECOVERABILITY_LABELS,
  STATUS_LABELS,
  STRATEGY_LABELS,
} from "@/lib/labels";
import { requireMerchantId } from "@/lib/session";
import { humanize } from "@/lib/humanize";

interface JourneyPageProps {
  readonly params: Promise<{ transactionId: string }>;
}

/** "Rules" unless a model actually produced the output; then name it. */
function SourceBadge({
  mode,
  model,
}: {
  readonly mode: string;
  readonly model: string | null;
}) {
  return mode === "llm" ? (
    <Badge variant="accent">AI · {model ?? "model"}</Badge>
  ) : (
    <Badge variant="neutral">Decided by rules</Badge>
  );
}

export default async function PaymentJourneyPage({ params }: JourneyPageProps) {
  const { transactionId } = await params;
  const merchantId = await requireMerchantId();
  const run = await loadPortfolioPipeline(merchantId);
  if (!run) notFound();

  const summary = summarizeDecisions(run.transactions, run.batch.results);
  const ordered = [...summary.payments].sort((a, b) =>
    a.transaction.createdAt < b.transaction.createdAt ? 1 : -1,
  );
  const index = ordered.findIndex((p) => p.transaction.id === transactionId);
  if (index === -1) notFound();

  const payment = ordered[index]!;
  const { transaction, result, decision, stoppedAt } = payment;
  const previous = ordered[index - 1];
  const next = ordered[index + 1];
  const detail =
    decision === "skip"
      ? null
      : await loadTransactionDiagnosis(merchantId, transactionId);

  const diagnosis = result.diagnosis;
  const strategy = result.strategy;
  const execution = result.execution?.result;
  const verification = result.verification?.verification;
  const failureLabel = detail
    ? FAILURE_LABELS[detail.failureReason.code]
    : STATUS_LABELS[transaction.status];

  return (
    <main className="flex-1 pb-12">
      <PageHeader
        breadcrumb={[
          { label: "Payments", href: "/transactions" },
          { label: transaction.id },
        ]}
        title={`${formatMoney(transaction.amount)} · ${failureLabel}`}
        description={`${transaction.id} · ${METHOD_LABELS[transaction.paymentMethod]} · ${transaction.attemptCount} attempt${transaction.attemptCount === 1 ? "" : "s"} · ${STATUS_LABELS[transaction.status]}`}
        actions={
          <nav aria-label="Other payments" className="flex gap-2">
            {previous ? (
              <Link
                href={`/dashboard/diagnosis/${previous.transaction.id}`}
                className="flex h-11 items-center gap-1 rounded border border-border bg-surface px-3 text-sm font-bold text-ink-2 hover:border-foreground"
              >
                <ChevronLeft aria-hidden="true" className="h-4 w-4" /> Newer
              </Link>
            ) : null}
            {next ? (
              <Link
                href={`/dashboard/diagnosis/${next.transaction.id}`}
                className="flex h-11 items-center gap-1 rounded border border-border bg-surface px-3 text-sm font-bold text-ink-2 hover:border-foreground"
              >
                Older <ChevronRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            ) : null}
          </nav>
        }
      />

      <div className="flex flex-col gap-6 px-4 pt-8 sm:px-8 lg:px-14">
        <section
          aria-labelledby="verdict-heading"
          className="bg-shell px-5 py-6 text-on-shell sm:px-8"
        >
          <div className="flex flex-wrap items-center gap-3">
            <h2
              id="verdict-heading"
              className="text-sm font-semibold text-on-shell-muted"
            >
              The decision
            </h2>
            <DecisionTag decision={decision} className="h-7 px-3 text-sm" />
            {strategy || diagnosis ? (
              <SourceBadge
                mode={
                  strategy?.meta.mode === "llm" || diagnosis?.meta.mode === "llm"
                    ? "llm"
                    : "rules"
                }
                model={strategy?.meta.model ?? diagnosis?.meta.model ?? null}
              />
            ) : null}
          </div>
          <p className="measure mt-3 text-lg font-semibold leading-relaxed">
            {decisionReason(result)}
          </p>
          <p className="mt-2 text-sm text-on-shell-muted">
            {decision === "act" && execution
              ? `${ACTION_LABELS[execution.action]}: ${OUTCOME_LABELS[execution.outcome].toLowerCase()}${execution.outcome === "success" ? `, ${formatMoney(execution.recoveredAmount)}` : ""}.`
              : DECISION_META[decision].meaning}
            {verification
              ? ` Independent check ${verification.verified ? "passed" : "failed"}.`
              : ""}
          </p>
          {decision === "wait" ? (
            <p className="mt-3 text-sm text-on-shell-muted">
              Approval happens in the CLI:{" "}
              <code className="rounded bg-shell-2 px-1.5 py-0.5 font-mono text-on-shell">
                recoverai approve
              </code>
              . This demo is read-only.
            </p>
          ) : null}
        </section>

        <Card>
          <CardHeader>
            <CardTitle>Journey</CardTitle>
            <CardDescription>Each stage it passed, and where it stopped.</CardDescription>
          </CardHeader>
          <CardContent>
            <JourneyLine decision={decision} stoppedAt={stoppedAt} />
          </CardContent>
        </Card>

        {diagnosis ? (
          <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Why it failed</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <p className="measure text-base text-foreground">
                  {humanize(diagnosis.diagnosis.explanation)}
                </p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                  <dt className="text-ink-2">Cause</dt>
                  <dd className="font-bold">
                    {DIAGNOSIS_LABELS[diagnosis.diagnosis.category]}
                  </dd>
                  <dt className="text-ink-2">Outlook</dt>
                  <dd className="font-bold">
                    {RECOVERABILITY_LABELS[diagnosis.diagnosis.recoverabilityAssessment]}
                  </dd>
                  <dt className="text-ink-2">Confidence</dt>
                  <dd className="font-bold tabular-nums">
                    {Math.round(diagnosis.diagnosis.confidence * 100)}%
                  </dd>
                  <dt className="text-ink-2">Could be tried</dt>
                  <dd className="flex flex-wrap gap-1.5">
                    {diagnosis.diagnosis.interventionEligibility.map((item) => (
                      <Badge key={item}>{INTERVENTION_LABELS[item]}</Badge>
                    ))}
                  </dd>
                </dl>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Evidence it relied on</CardTitle>
                <CardDescription>
                  Weight is how strongly each fact shaped the diagnosis, from 0 to 1.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col divide-y divide-border">
                  {diagnosis.diagnosis.evidence.map((item) => (
                    <li key={item.id} className="flex flex-col gap-1.5 py-3 first:pt-0">
                      <div className="flex items-start justify-between gap-4">
                        <p className="text-sm font-semibold text-foreground">
                          {humanize(item.fact)}
                        </p>
                        <span className="shrink-0 text-sm font-bold tabular-nums">
                          {item.weight.toFixed(2)}
                        </span>
                      </div>
                      <span aria-hidden="true" className="h-1.5 bg-muted">
                        <span
                          className="block h-full bg-foreground"
                          style={{ width: `${item.weight * 100}%` }}
                        />
                      </span>
                      <p className="text-sm text-ink-2">{humanize(item.relevance)}</p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        ) : null}

        {strategy ? (
          <Card>
            <CardHeader>
              <CardTitle>How the decision was made</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="flex flex-col gap-4">
                {detail ? (
                  <li className="grid grid-cols-1 gap-1 sm:grid-cols-[12rem_1fr] sm:gap-6">
                    <span className="station-label pt-0.5 text-ink-2">First signal</span>
                    <div className="flex flex-col gap-3">
                      <div className="flex flex-wrap gap-x-8 gap-y-2">
                        <ScoreRamp label="Risk" value={detail.risk.riskScore} />
                        <ScoreRamp
                          label="Recoverability"
                          value={detail.risk.recoverabilityScore}
                        />
                      </div>
                      <p className="text-sm text-foreground">
                        Risk scoring rated this{" "}
                        {PRIORITY_LABELS[detail.risk.priority].toLowerCase()} priority
                        (risk {detail.risk.riskScore}/100, recoverability{" "}
                        {detail.risk.recoverabilityScore}/100) and suggested{" "}
                        <strong>
                          {STRATEGY_LABELS[detail.risk.recommendedStrategy].toLowerCase()}
                        </strong>
                        . An input, not the decision.
                      </p>
                    </div>
                  </li>
                ) : null}
                {detail ? (
                  <li className="grid grid-cols-1 gap-1 sm:grid-cols-[12rem_1fr] sm:gap-6">
                    <span className="station-label pt-0.5 text-ink-2">
                      Allowed by policy
                    </span>
                    <p className="flex flex-wrap gap-1.5">
                      {detail.allowedStrategies.map((s) => (
                        <Badge key={s}>{STRATEGY_LABELS[s]}</Badge>
                      ))}
                    </p>
                  </li>
                ) : null}
                <li className="grid grid-cols-1 gap-1 sm:grid-cols-[12rem_1fr] sm:gap-6">
                  <span className="station-label pt-0.5 text-ink-2">Final decision</span>
                  <div className="flex flex-col gap-1">
                    <p className="text-base font-bold">
                      {STRATEGY_LABELS[strategy.decision.strategy]}
                      {strategy.decision.requiresHumanApproval ? (
                        <span className="font-normal text-ink-2">
                          {" "}
                          · needs a person&apos;s approval
                        </span>
                      ) : null}
                    </p>
                    <p className="measure text-sm text-ink-2">
                      {strategy.meta.mode === "llm"
                        ? humanize(strategy.decision.rationale)
                        : "Picked by fixed rules from the strategies policy allowed, using the cause and outlook above."}
                    </p>
                  </div>
                </li>
              </ol>
            </CardContent>
          </Card>
        ) : null}

        {diagnosis && diagnosis.diagnosis.limitations.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Limits of this diagnosis</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-2">
                {diagnosis.diagnosis.limitations.map((limitation) => (
                  <li key={limitation} className="flex gap-2 text-sm text-ink-2">
                    <ShieldAlert
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 text-ink-wait"
                    />
                    <span className="measure">{humanize(limitation)}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : null}

        <details className="group border-t border-foreground">
          <summary className="flex min-h-12 cursor-pointer items-center justify-between px-5 text-base font-bold marker:content-none">
            Provenance
            <span className="text-sm font-normal text-ink-2">
              Run timing, agents and checks
            </span>
          </summary>
          <div className="border-t border-border px-5 py-4">
            <dl className="grid grid-cols-1 gap-x-8 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
              {diagnosis ? (
                <>
                  <dt className="text-ink-2">Diagnosis</dt>
                  <dd>
                    {diagnosis.meta.mode === "llm"
                      ? `AI (${diagnosis.meta.model})`
                      : "Rules"}{" "}
                    · {diagnosis.meta.latencyMs} ms · 
                    {diagnosis.diagnosis.metadata.agentVersion}
                    {diagnosis.meta.fallbackReason
                      ? ` · ${diagnosis.meta.fallbackReason}`
                      : ""}
                  </dd>
                </>
              ) : null}
              {strategy ? (
                <>
                  <dt className="text-ink-2">Strategy</dt>
                  <dd>
                    {strategy.meta.mode === "llm"
                      ? `AI (${strategy.meta.model})`
                      : "Rules"}{" "}
                    · {strategy.meta.latencyMs} ms · 
                    {strategy.decision.metadata.agentVersion}
                  </dd>
                </>
              ) : null}
              {execution ? (
                <>
                  <dt className="text-ink-2">Recovery</dt>
                  <dd>
                    {ACTION_LABELS[execution.action]} · 
                    {OUTCOME_LABELS[execution.outcome]}
                    {execution.blockedReason ? ` · ${execution.blockedReason}` : ""} · 
                    <span className="font-mono text-xs">{execution.executionId}</span>
                  </dd>
                </>
              ) : null}
              {detail && execution && execution.outcome !== "blocked" ? (
                <>
                  <dt className="text-ink-2">Simulation estimate</dt>
                  <dd>
                    {Math.round(detail.simulationProfile.probabilityOfSuccess * 100)}%
                    chance, from: {detail.simulationProfile.factors.join("; ")}
                  </dd>
                </>
              ) : null}
              {verification ? (
                <>
                  <dt className="text-ink-2">Independent check</dt>
                  <dd>
                    {verification.verified
                      ? "Passed"
                      : `Failed: ${verification.reasons.join("; ")}`}
                  </dd>
                </>
              ) : null}
              <dt className="text-ink-2">Run finished</dt>
              <dd className="tabular-nums">{result.metadata.completedAt}</dd>
            </dl>
          </div>
        </details>
      </div>
    </main>
  );
}

/** A score on the report's stepped five-tone ramp: five cells, filled to the score's band. */
function ScoreRamp({ label, value }: { readonly label: string; readonly value: number }) {
  const filled = Math.min(5, Math.max(0, Math.ceil(value / 20)));
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-28 text-ink-2">{label}</span>
      <span aria-hidden="true" className="flex gap-0.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={
              i < filled ? "h-3 w-5 bg-foreground" : "h-3 w-5 border border-border"
            }
            style={i < filled ? { opacity: 0.35 + i * 0.16 } : undefined}
          />
        ))}
      </span>
      <span className="font-semibold tabular-nums">{value}/100</span>
    </div>
  );
}
