import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { formatMoney } from "@/lib/format";
import { FAILURE_LABELS, METHOD_LABELS, STATUS_LABELS } from "@/lib/labels";
import { classifyFailure } from "@recoverai/analysis";
import { decisionReason, type DecidedPayment } from "@/lib/decisions";
import { DecisionTag } from "./decision";

/**
 * Payments as rows that are links in full, so the whole row opens the
 * payment's journey. Columns on wide screens; a stacked card-free row on
 * phones that keeps the decision visible.
 */
export function PaymentList({ payments, showReason = true }: { readonly payments: readonly DecidedPayment[]; readonly showReason?: boolean }) {
  return (
    <div>
      <div
        aria-hidden="true"
        className="station-label hidden grid-cols-[minmax(9rem,1.1fr)_minmax(8rem,1fr)_6.5rem_minmax(0,2.4fr)_1.25rem] gap-4 border-b border-foreground pb-2.5 text-ink-2 md:grid"
      >
        <span>Payment</span>
        <span>Failure</span>
        <span>Decision</span>
        <span>{showReason ? "Why" : "Method"}</span>
        <span />
      </div>
      <ul className="divide-y divide-border">
        {payments.map(({ transaction, result, decision }) => {
          const failure = transaction.status === "failed" || transaction.status === "abandoned" ? FAILURE_LABELS[classifyFailure(transaction).code] : STATUS_LABELS[transaction.status];
          return (
            <li key={transaction.id}>
              <Link
                href={`/dashboard/diagnosis/${transaction.id}`}
                className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-3.5 transition-colors duration-150 hover:bg-muted/70 md:grid-cols-[minmax(9rem,1.1fr)_minmax(8rem,1fr)_6.5rem_minmax(0,2.4fr)_1.25rem]"
              >
                <span className="flex flex-col">
                  <span className="text-base font-bold tabular-nums text-foreground">{formatMoney(transaction.amount)}</span>
                  <span className="font-mono text-xs text-muted-foreground">{transaction.id}</span>
                </span>
                <span className="col-start-1 text-sm text-ink-2 md:col-start-auto">
                  {failure}
                  {transaction.paymentMethod !== "unknown" ? (
                    <span className="text-muted-foreground"> · {METHOD_LABELS[transaction.paymentMethod]}</span>
                  ) : null}
                </span>
                <span className="col-start-2 row-start-1 justify-self-end md:col-start-auto md:row-start-auto md:justify-self-start">
                  <DecisionTag decision={decision} />
                </span>
                {showReason ? (
                  <span className="col-span-2 line-clamp-2 text-sm text-ink-2 md:col-span-1">{decisionReason(result)}</span>
                ) : (
                  <span className="hidden md:block" />
                )}
                <ChevronRight
                  aria-hidden="true"
                  className="hidden h-5 w-5 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 md:block"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
