import Link from "next/link";
import { Route } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DecisionTag, LineSwatch } from "@/components/transit/decision";
import { JourneyLine } from "@/components/transit/journey-line";
import { loadPortfolioPipeline } from "@/lib/pipeline";
import { DECISIONS_ON_THE_LINE, DECISION_META, summarizeDecisions, type LineDecision } from "@/lib/decisions";
import { formatCount, formatMoney } from "@/lib/format";
import { DIAGNOSIS_LABELS, STRATEGY_LABELS } from "@/lib/labels";
import { requireMerchantId } from "@/lib/session";
import type { DiagnosisCategory } from "@recoverai/agents";
import type { RecoveryStrategyType } from "@recoverai/core";

export default async function RecoveryRunPage() {
  const merchantId = await requireMerchantId();
  const run = await loadPortfolioPipeline(merchantId);

  if (!run) {
    return (
      <main className="flex-1">
        <PageHeader title="Recovery run" />
        <EmptyState icon={Route} title="No run yet" description="A run appears here once payments are loaded for this merchant." />
      </main>
    );
  }

  const summary = summarizeDecisions(run.transactions, run.batch.results);
  const metrics = run.batch.metrics;
  const acted = summary.payments.filter((p) => p.decision === "act");
  const recoveredCount = acted.filter((p) => p.result.execution?.result.outcome === "success").length;
  const journeys = summary.payments
    .filter((p) => p.decision !== "skip")
    .sort((a, b) => b.transaction.amount.amount - a.transaction.amount.amount);

  const outcomeLine = (decision: LineDecision): string => {
    const n = summary.byDecision[decision].count;
    if (decision === "act") return `${formatCount(recoveredCount)} of ${formatCount(n)} recovered, ${formatMoney(summary.recoveredSimulated)}`;
    if (decision === "wait") return `${formatCount(n)} waiting for a person to approve`;
    if (decision === "block") return `${formatCount(n)} refused, nothing attempted`;
    return `${formatCount(n)} handed to manual review`;
  };

  const diagnosisEntries = (Object.entries(metrics.diagnosisBreakdown) as [DiagnosisCategory, number][]).sort(([, a], [, b]) => b - a);
  const strategyEntries = (Object.entries(metrics.strategyBreakdown) as [RecoveryStrategyType, number][]).sort(([, a], [, b]) => b - a);
  const maxDiagnosis = Math.max(1, ...diagnosisEntries.map(([, n]) => n));
  const maxStrategy = Math.max(1, ...strategyEntries.map(([, n]) => n));

  return (
    <main className="flex-1 pb-12">
      <PageHeader
        title="Recovery run"
        description="What happened on each line: where RecoverAI acted, what it recovered, and what it deliberately left alone."
      />

      <div className="flex flex-col gap-6 px-4 pt-8 sm:px-8 lg:px-14">
        <section aria-labelledby="run-heading" className="bg-shell px-5 py-6 text-on-shell sm:px-8">
          <h2 id="run-heading" className="text-sm font-semibold text-on-shell-muted">
            Recovered by acting
          </h2>
          <p className="mt-1 text-3xl font-bold tracking-[-0.02em] tabular-nums">
            {formatMoney(summary.recoveredSimulated)}
            <span className="text-lg font-semibold text-on-shell-muted"> of {formatMoney(summary.atRisk.amount)} at risk</span>
          </p>
          <p className="measure mt-2 text-base">
            It acted on {formatCount(acted.length)} of {formatCount(summary.atRisk.count)} failed payments and left the rest alone on purpose.
            Independent checks passed: {formatCount(summary.verifiedCount)} of {formatCount(summary.checkedCount)}.
          </p>
        </section>

        <Card>
          <CardHeader>
            <CardTitle>By line</CardTitle>
          </CardHeader>
          <CardContent className="px-0 pb-2">
            <ul className="divide-y divide-border">
              {DECISIONS_ON_THE_LINE.map((decision) => (
                <li key={decision}>
                  <Link
                    href={`/transactions?decision=${decision}`}
                    className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 transition-colors duration-150 hover:bg-muted/70 md:grid-cols-[7rem_1fr_minmax(12rem,auto)_7rem]"
                  >
                    <DecisionTag decision={decision} className="justify-self-start" />
                    <span className="text-sm text-ink-2">{DECISION_META[decision].meaning}</span>
                    <span className="col-span-3 text-sm font-semibold md:col-span-1">{outcomeLine(decision)}</span>
                    <span className="col-start-3 row-start-1 flex flex-col items-end md:col-start-auto md:row-start-auto">
                      <span className="text-base font-bold tabular-nums">{formatMoney(summary.byDecision[decision].amount)}</span>
                      <span className="text-xs text-muted-foreground">at risk on this line</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Every journey</CardTitle>
            <CardDescription>Largest first. Open one to see its evidence.</CardDescription>
          </CardHeader>
          <ul className="divide-y divide-border">
            {journeys.map(({ transaction, decision, stoppedAt }) => (
              <li key={transaction.id}>
                <Link
                  href={`/dashboard/diagnosis/${transaction.id}`}
                  className="flex flex-col gap-4 px-5 py-4 transition-colors duration-150 hover:bg-muted/70 lg:flex-row lg:items-center lg:gap-8"
                >
                  <span className="flex min-w-[11rem] items-center justify-between gap-3 lg:flex-col lg:items-start">
                    <span className="flex flex-col">
                      <span className="text-base font-bold tabular-nums">{formatMoney(transaction.amount)}</span>
                      <span className="font-mono text-xs text-muted-foreground">{transaction.id}</span>
                    </span>
                    <DecisionTag decision={decision} />
                  </span>
                  <JourneyLine decision={decision} stoppedAt={stoppedAt} className="hidden flex-1 lg:flex" />
                  <JourneyLine decision={decision} stoppedAt={stoppedAt} compact className="lg:hidden" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <BreakdownCard
            title="Causes diagnosed"
            description={`For the ${formatCount(diagnosisEntries.reduce((n, [, c]) => n + c, 0))} payments that reached diagnosis. Payments refused at detection are not diagnosed.`}
            entries={diagnosisEntries.map(([key, n]) => [DIAGNOSIS_LABELS[key], n])}
            max={maxDiagnosis}
            empty="No payment reached diagnosis."
          />
          <BreakdownCard
            title="Strategies chosen"
            entries={strategyEntries.map(([key, n]) => [STRATEGY_LABELS[key], n])}
            max={maxStrategy}
            empty="No payment reached strategy."
          />
        </div>

        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LineSwatch decision="skip" />
          {formatCount(summary.byDecision.skip.count)} payments in this run did not fail and needed nothing.
        </p>
      </div>
    </main>
  );
}

function BreakdownCard({
  title,
  description,
  entries,
  max,
  empty,
}: {
  readonly title: string;
  readonly description?: string;
  readonly entries: readonly (readonly [string, number])[];
  readonly max: number;
  readonly empty: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="text-sm text-ink-2">{empty}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {entries.map(([label, count]) => (
              <li key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm">
                <span className="text-ink-2">{label}</span>
                <span className="font-bold tabular-nums">{formatCount(count)}</span>
                <span aria-hidden="true" className="col-span-2 h-1.5 bg-muted">
                  <span className="block h-full bg-foreground" style={{ width: `${(count / max) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
