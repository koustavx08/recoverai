import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DecisionBand } from "@/components/transit/decision-band";
import { PaymentList } from "@/components/transit/payment-list";
import { loadDashboardAnalysis } from "@/lib/analysis";
import { loadPortfolioPipeline } from "@/lib/pipeline";
import { summarizeDecisions } from "@/lib/decisions";
import { formatCount, formatMoney } from "@/lib/format";
import { FAILURE_LABELS, merchantName } from "@/lib/labels";
import { requireMerchantId } from "@/lib/session";
import type { FailureReasonCode } from "@recoverai/core";

function plural(count: number, one: string, many: string): string {
  return `${formatCount(count)} ${count === 1 ? one : many}`;
}

export default async function OverviewPage() {
  const merchantId = await requireMerchantId();
  const [run, analysis] = await Promise.all([loadPortfolioPipeline(merchantId), loadDashboardAnalysis(merchantId)]);

  if (!run) {
    return (
      <main className="flex-1">
        <PageHeader title="Overview" />
        <EmptyState
          icon={BarChart3}
          title="No payments to show yet"
          description="Once failed or abandoned payments are loaded, this page shows where each one went: acted on, waiting, blocked, or sent to a person."
          action={{ label: "See how RecoverAI decides", href: "/demo" }}
        />
      </main>
    );
  }

  const summary = summarizeDecisions(run.transactions, run.batch.results);
  const { act, wait, block, escalate, skip } = summary.byDecision;
  const heldBack = wait.count + block.count + escalate.count;
  const atRiskPayments = summary.payments
    .filter((p) => p.decision !== "skip")
    .sort((a, b) => b.transaction.amount.amount - a.transaction.amount.amount);

  const failureEntries = analysis
    ? (Object.entries(analysis.failureBreakdown) as [FailureReasonCode, number][]).filter(([, n]) => n > 0).sort(([, a], [, b]) => b - a)
    : [];
  const maxFailure = Math.max(1, ...failureEntries.map(([, n]) => n));

  const keyFigures = [
    { label: "Recovered by acting", value: formatMoney(summary.recoveredSimulated), note: `from ${plural(act.count, "payment", "payments")} RecoverAI acted on` },
    {
      label: "Projected recoverable",
      value: analysis ? formatMoney(analysis.revenue.estimatedRecoverableAmount) : "—",
      note: "estimate from risk scoring",
    },
    { label: "Checks passed", value: `${formatCount(summary.verifiedCount)} of ${formatCount(summary.checkedCount)}`, note: "independent re-check of each result" },
    { label: "Needed nothing", value: formatCount(skip.count), note: "payments that did not fail" },
  ];

  return (
    <main className="flex-1 pb-16">
      <PageHeader title="Overview" description={`Where every failed payment for ${merchantName(merchantId)} went in this run, and why.`} />

      <div className="flex flex-col gap-10 px-4 pt-8 sm:px-8 lg:px-14">
        <section aria-labelledby="at-risk-heading" className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col gap-1 lg:col-span-7">
            <h2 id="at-risk-heading" className="text-base font-semibold">
              Revenue at risk this run
            </h2>
            <p className="text-4xl font-semibold tabular-nums tracking-[-0.03em]">{formatMoney(summary.atRisk.amount)}</p>
            <p className="text-sm text-muted-foreground">{plural(summary.atRisk.count, "failed or abandoned payment", "failed or abandoned payments")}</p>
          </div>
          <div className="flex flex-col justify-between gap-4 bg-shell px-6 py-5 text-on-shell lg:col-span-5">
            <p className="text-lg font-medium leading-snug tracking-[-0.005em]">
              RecoverAI acted on {plural(act.count, "payment", "payments")} and held back on {formatCount(heldBack)}: {formatCount(block.count)} blocked,{" "}
              {formatCount(wait.count)} waiting for approval, {formatCount(escalate.count)} sent to a person.
            </p>
            <p className="text-sm text-on-shell-muted">Decided by fixed rules; each result independently re-checked.</p>
          </div>
        </section>

        <DecisionBand summary={summary} />

        <section aria-label="Key figures" className="grid grid-cols-2 gap-x-6 gap-y-6 border-t border-border pt-5 lg:grid-cols-4">
          {keyFigures.map((figure) => (
            <div key={figure.label} className="flex flex-col gap-0.5">
              <p className="text-sm font-semibold">{figure.label}</p>
              <p className="text-2xl font-semibold tabular-nums tracking-[-0.02em]">{figure.value}</p>
              <p className="text-sm text-muted-foreground">{figure.note}</p>
            </div>
          ))}
        </section>

        <div className="grid grid-cols-1 gap-10 xl:grid-cols-12">
          <Card className="xl:col-span-8">
            <CardHeader className="flex-row flex-wrap items-baseline justify-between gap-2">
              <CardTitle>Decisions, largest first</CardTitle>
              <Link href="/transactions" className="text-sm font-semibold underline-offset-4 hover:underline">
                All payments →
              </Link>
            </CardHeader>
            <PaymentList payments={atRiskPayments} />
          </Card>

          {failureEntries.length > 0 ? (
            <Card className="xl:col-span-4">
              <CardHeader>
                <CardTitle>Why payments failed</CardTitle>
                <CardDescription>Classified by fixed rules before any decision is made.</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col gap-3">
                  {failureEntries.map(([code, count]) => (
                    <li key={code} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm">
                      <span className="text-ink-2">{FAILURE_LABELS[code]}</span>
                      <span className="font-semibold tabular-nums">{formatCount(count)}</span>
                      <span aria-hidden="true" className="col-span-2 h-1.5 bg-muted">
                        <span className="block h-full bg-foreground" style={{ width: `${(count / maxFailure) * 100}%` }} />
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </main>
  );
}
