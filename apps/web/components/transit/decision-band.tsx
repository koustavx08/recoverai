import Link from "next/link";
import { formatCount, formatMoney } from "@/lib/format";
import { DECISIONS_ON_THE_LINE, DECISION_META, type DecisionSummary } from "@/lib/decisions";
import { cn } from "@/lib/utils";

const FILL: Readonly<Record<(typeof DECISIONS_ON_THE_LINE)[number], string>> = {
  act: "bg-line-act",
  wait: "bg-line-wait",
  block: "bg-line-block",
  escalate: "bg-line-escalate",
};

/**
 * The signature: an allocation bar, the way an annual report shows where the
 * money went. The rupees at risk split into Act, Wait, Block and Escalate,
 * each segment as wide as its share, each labelled under its own rule with
 * its amount and payment count. It shows at a glance how much RecoverAI
 * chose not to act on.
 */
export function DecisionBand({ summary }: { readonly summary: DecisionSummary }) {
  const totalAmount = Math.max(1, summary.atRisk.amount.amount);
  const segments = DECISIONS_ON_THE_LINE.map((decision) => ({
    decision,
    totals: summary.byDecision[decision],
    share: summary.byDecision[decision].amount.amount / totalAmount,
  })).filter((s) => s.totals.count > 0);

  return (
    <figure aria-labelledby="band-caption" className="flex flex-col gap-0">
      <figcaption id="band-caption" className="sr-only">
        Where the {formatMoney(summary.atRisk.amount)} at risk went:{" "}
        {segments.map((s) => `${DECISION_META[s.decision].label} ${formatMoney(s.totals.amount)} across ${s.totals.count} payments`).join("; ")}.
      </figcaption>

      <div aria-hidden="true" className="flex h-10 w-full">
        {segments.map((s, index) => (
          <span key={s.decision} className={cn(FILL[s.decision], index > 0 && "border-l-2 border-background")} style={{ width: `${s.share * 100}%` }} />
        ))}
      </div>

      {/* Labels: one column per segment on wide screens (same widths as the bar), stacked on phones. */}
      <ol className="mt-0 hidden md:flex">
        {segments.map((s) => (
          <li key={s.decision} className="min-w-0 border-l border-foreground pl-3 pr-3 pt-3" style={{ width: `${s.share * 100}%` }}>
            <SegmentLabel decision={s.decision} amount={formatMoney(s.totals.amount)} count={s.totals.count} share={s.share} />
          </li>
        ))}
      </ol>
      <ol className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 md:hidden">
        {segments.map((s) => (
          <li key={s.decision} className="border-l border-foreground pl-3">
            <SegmentLabel decision={s.decision} amount={formatMoney(s.totals.amount)} count={s.totals.count} share={s.share} />
          </li>
        ))}
      </ol>
    </figure>
  );
}

function SegmentLabel({ decision, amount, count, share }: { readonly decision: (typeof DECISIONS_ON_THE_LINE)[number]; readonly amount: string; readonly count: number; readonly share: number }) {
  return (
    <Link href={`/transactions?decision=${decision}`} className="group flex flex-col">
      <span className="flex items-center gap-2 text-sm font-semibold">
        <span aria-hidden="true" className={cn("h-2.5 w-2.5 shrink-0", FILL[decision])} />
        <span className="group-hover:underline">{DECISION_META[decision].label}</span>
      </span>
      <span className="mt-1 text-xl font-semibold tabular-nums tracking-[-0.01em]">{amount}</span>
      <span className="text-sm tabular-nums text-muted-foreground">
        {formatCount(count)} {count === 1 ? "payment" : "payments"} · {Math.round(share * 100)}%
      </span>
    </Link>
  );
}
