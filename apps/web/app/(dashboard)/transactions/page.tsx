import Link from "next/link";
import { ListOrdered, Search } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/empty-state";
import { Card } from "@/components/ui/card";
import { PaymentList } from "@/components/transit/payment-list";
import { LineSwatch } from "@/components/transit/decision";
import { loadPortfolioPipeline } from "@/lib/pipeline";
import { DECISION_META, summarizeDecisions, type Decision } from "@/lib/decisions";
import { formatCount } from "@/lib/format";
import { requireMerchantId } from "@/lib/session";
import { cn } from "@/lib/utils";

const DECISION_FILTERS: readonly Decision[] = ["act", "wait", "block", "escalate", "skip"];
const SORTS = { newest: "Newest", amount: "Largest" } as const;
type Sort = keyof typeof SORTS;

function isDecision(value: string | undefined): value is Decision {
  return value !== undefined && (DECISION_FILTERS as readonly string[]).includes(value);
}

interface PaymentsPageProps {
  readonly searchParams: Promise<{ decision?: string; q?: string; sort?: string }>;
}

export default async function PaymentsPage({ searchParams }: PaymentsPageProps) {
  const params = await searchParams;
  const decisionFilter = isDecision(params.decision) ? params.decision : undefined;
  const query = (params.q ?? "").trim().toLowerCase();
  const sort: Sort = params.sort === "amount" ? "amount" : "newest";
  const merchantId = await requireMerchantId();
  const run = await loadPortfolioPipeline(merchantId);

  const href = (next: { decision?: Decision; sort?: Sort }) => {
    const search = new URLSearchParams();
    const decision = "decision" in next ? next.decision : decisionFilter;
    if (decision) search.set("decision", decision);
    if (query) search.set("q", query);
    const nextSort = next.sort ?? sort;
    if (nextSort !== "newest") search.set("sort", nextSort);
    const qs = search.toString();
    return qs ? `/transactions?${qs}` : "/transactions";
  };

  if (!run) {
    return (
      <main className="flex-1">
        <PageHeader title="Payments" />
        <EmptyState icon={ListOrdered} title="No payments loaded yet" description="Payments appear here once transaction data is loaded for this merchant." />
      </main>
    );
  }

  const summary = summarizeDecisions(run.transactions, run.batch.results);
  const filtered = summary.payments
    .filter((p) => !decisionFilter || p.decision === decisionFilter)
    .filter((p) => !query || p.transaction.id.toLowerCase().includes(query))
    .sort((a, b) =>
      sort === "amount"
        ? b.transaction.amount.amount - a.transaction.amount.amount
        : a.transaction.createdAt < b.transaction.createdAt
          ? 1
          : -1,
    );

  return (
    <main className="flex-1 pb-12">
      <PageHeader
        title="Payments"
        description="Every payment in this run and the decision RecoverAI made on it. Open one to follow its journey."
      />

      <div className="flex flex-col gap-4 px-4 pt-8 sm:px-8 lg:px-14">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <nav aria-label="Filter by decision" className="flex flex-wrap gap-2">
            <Chip href={href({ decision: undefined })} active={!decisionFilter} count={summary.payments.length}>
              All
            </Chip>
            {DECISION_FILTERS.map((decision) => {
              const count = summary.byDecision[decision].count;
              return (
                <Chip key={decision} href={href({ decision })} active={decisionFilter === decision} count={count} disabled={count === 0}>
                  <LineSwatch decision={decision} className="w-4" />
                  {DECISION_META[decision].label}
                </Chip>
              );
            })}
          </nav>

          <div className="flex flex-wrap items-center gap-3">
            <form action="/transactions" className="relative">
              {decisionFilter ? <input type="hidden" name="decision" value={decisionFilter} /> : null}
              {sort !== "newest" ? <input type="hidden" name="sort" value={sort} /> : null}
              <label htmlFor="payment-search" className="sr-only">
                Find a payment by ID
              </label>
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="payment-search"
                name="q"
                defaultValue={params.q ?? ""}
                placeholder="Find by ID, e.g. txn_00007"
                className="h-11 w-64 rounded border border-border bg-surface pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground"
              />
            </form>
            <nav aria-label="Sort" className="flex rounded border border-border bg-surface p-1">
              {(Object.keys(SORTS) as Sort[]).map((key) => (
                <Link
                  key={key}
                  href={href({ sort: key })}
                  aria-current={sort === key ? "true" : undefined}
                  className={cn(
                    "flex h-9 items-center rounded px-3 text-sm font-bold",
                    sort === key ? "bg-shell text-on-shell" : "text-ink-2 hover:bg-muted",
                  )}
                >
                  {SORTS[key]}
                </Link>
              ))}
            </nav>
          </div>
        </div>

        <Card>
          {filtered.length > 0 ? (
            <div className="pt-2">
              <PaymentList payments={filtered} />
            </div>
          ) : (
            <EmptyState
              icon={ListOrdered}
              title="No payments match"
              description={query ? `Nothing matches “${params.q}”. Check the ID, or clear the search.` : "No payment ended with this decision in this run."}
              action={{ label: "Show all payments", href: "/transactions" }}
            />
          )}
        </Card>
        <p className="text-sm text-muted-foreground">
          Showing {formatCount(filtered.length)} of {formatCount(summary.payments.length)} payments.
        </p>
      </div>
    </main>
  );
}

function Chip({
  href,
  active,
  count,
  disabled,
  children,
}: {
  readonly href: string;
  readonly active: boolean;
  readonly count: number;
  readonly disabled?: boolean;
  readonly children: React.ReactNode;
}) {
  const className = cn(
    "flex h-11 items-center gap-2 rounded border px-3.5 text-sm font-bold transition-colors duration-150",
    active ? "border-shell bg-shell text-on-shell" : "border-border bg-surface text-ink-2 hover:border-foreground",
    disabled && "pointer-events-none opacity-50",
  );
  if (disabled) {
    return (
      <span aria-disabled="true" className={className}>
        {children}
        <span className="tabular-nums font-normal">{formatCount(count)}</span>
      </span>
    );
  }
  return (
    <Link href={href} aria-current={active ? "true" : undefined} className={className}>
      {children}
      <span className="tabular-nums font-normal opacity-80">{formatCount(count)}</span>
    </Link>
  );
}
