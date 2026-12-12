import { GitBranch } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/empty-state";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { DecisionTag, LineSwatch } from "@/components/transit/decision";
import { JourneyLine } from "@/components/transit/journey-line";
import { loadDemoScenarios, type DemoScenarioView } from "@/lib/demo";
import { classifyDecision, decidedAt, DECISION_META, type Decision } from "@/lib/decisions";
import { formatMoney } from "@/lib/format";
import { humanize } from "@/lib/humanize";
import { ACTION_LABELS, DIAGNOSIS_LABELS, OUTCOME_LABELS, PRIORITY_LABELS, STRATEGY_LABELS } from "@/lib/labels";

const TILE_ORDER: readonly Decision[] = ["act", "wait", "block", "escalate", "skip"];

export default async function HowItDecidesPage() {
  const view = await loadDemoScenarios();

  if (!view) {
    return (
      <main className="flex-1">
        <PageHeader title="How RecoverAI decides" />
        <EmptyState icon={GitBranch} title="The demo cases could not load" description="Try again in a moment. The cases run through the real pipeline on every visit." />
      </main>
    );
  }

  const cases = view.scenarios.map((scenario) => ({
    scenario,
    decision: classifyDecision(scenario.result),
    stoppedAt: decidedAt(scenario.result),
  }));
  const firstCaseFor = (decision: Decision) => cases.find((c) => c.decision === decision);

  return (
    <main className="flex-1 pb-12">
      <PageHeader
        title="How RecoverAI decides"
        description="It does not try to recover every payment. These five real cases each end on a different line; restraint is the point."
      />

      <div className="flex flex-col gap-8 px-4 pt-8 sm:px-8 lg:px-14">
        <nav aria-label="Cases by decision" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {TILE_ORDER.map((decision) => {
            const match = firstCaseFor(decision);
            if (!match) return null;
            return (
              <a
                key={decision}
                href={`#${match.scenario.id}`}
                className="group flex min-h-28 flex-col gap-2 border-t-2 border-foreground pt-3 transition-colors duration-150 hover:bg-muted/60"
              >
                <span className="flex items-center gap-2">
                  <LineSwatch decision={decision} />
                  <span className="text-base font-bold">{DECISION_META[decision].label}</span>
                </span>
                <span className="text-sm text-ink-2">{DECISION_META[decision].meaning}</span>
                <span className="mt-auto text-sm font-bold text-foreground underline group-hover:underline">{match.scenario.title}</span>
              </a>
            );
          })}
        </nav>

        <div className="flex flex-col gap-6">
          {cases.map(({ scenario, decision, stoppedAt }) => (
            <CaseCard key={scenario.id} scenario={scenario} decision={decision} stoppedAt={stoppedAt} />
          ))}
        </div>
      </div>
    </main>
  );
}

function CaseCard({ scenario, decision, stoppedAt }: { readonly scenario: DemoScenarioView; readonly decision: Decision; readonly stoppedAt: number }) {
  const { result } = scenario;
  const detection = result.detection?.result;
  const execution = result.execution?.result;

  const stages: readonly { readonly label: string; readonly text: string | null }[] = [
    {
      label: "Detection",
      text: detection
        ? detection.detected
          ? detection.actionable
            ? "A failed payment worth looking at."
            : `Recorded, but not worth pursuing: ${humanize(detection.reason)}`
          : "Nothing failed. Nothing to do."
        : null,
    },
    {
      label: "Prioritization",
      text: result.prioritization ? `${PRIORITY_LABELS[result.prioritization.result.priority]} priority (score ${result.prioritization.result.score}/100).` : null,
    },
    {
      label: "Diagnosis",
      text: result.diagnosis
        ? `${DIAGNOSIS_LABELS[result.diagnosis.diagnosis.category]}. ${humanize(result.diagnosis.diagnosis.explanation)}`
        : null,
    },
    {
      label: "Strategy",
      text: result.strategy
        ? `${STRATEGY_LABELS[result.strategy.decision.strategy]}${result.strategy.decision.requiresHumanApproval ? ", only with a person's approval" : ""}. ${
            result.strategy.meta.mode === "llm" ? humanize(result.strategy.decision.rationale) : "Picked by fixed rules from what policy allowed."
          }`
        : null,
    },
    {
      label: "Recovery",
      text: execution
        ? `${ACTION_LABELS[execution.action]}: ${OUTCOME_LABELS[execution.outcome].toLowerCase()}${execution.outcome === "success" ? `, ${formatMoney(execution.recoveredAmount)}` : ""}.`
        : null,
    },
    {
      label: "Verification",
      text: result.verification ? (result.verification.verification.verified ? "Independent check passed." : "Independent check failed.") : null,
    },
  ];

  return (
    <Card id={scenario.id} className="scroll-mt-20">
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-bold">{scenario.title}</h2>
          <p className="text-sm text-ink-2">
            <span className="font-bold tabular-nums text-foreground">{formatMoney(scenario.amount)}</span>
            <span className="font-mono text-xs"> · {scenario.id}</span>
          </p>
        </div>
        <DecisionTag decision={decision} className="h-7 px-3 text-sm" />
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <p className="measure text-base text-foreground">{humanize(scenario.narrative)}</p>
        <JourneyLine decision={decision} stoppedAt={stoppedAt} />
        <ol className="flex flex-col divide-y divide-border border-t border-border">
          {stages.map((stage) => (
            <li key={stage.label} className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[9rem_1fr] sm:gap-6">
              <span className="station-label pt-0.5 text-ink-2">{stage.label}</span>
              {stage.text ? (
                <p className="measure text-sm text-foreground">{stage.text}</p>
              ) : (
                <p className="text-sm text-muted-foreground">Did not run; the payment stopped earlier.</p>
              )}
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
