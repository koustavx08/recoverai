import Link from "next/link";
import { ScrollText } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { loadRecordedAuditEvents, type AuditFeed } from "@/lib/audit";
import { formatCount, formatDateTime } from "@/lib/format";
import { requireMerchantId } from "@/lib/session";
import { cn } from "@/lib/utils";
import type { AuditEventType } from "@recoverai/core";

const EVENT_LABELS: Readonly<Record<AuditEventType, string>> = {
  transaction_ingested: "Payment loaded",
  risk_assessed: "Risk scored",
  strategy_selected: "Strategy chosen",
  recovery_action_executed: "Recovery carried out",
  recovery_verified: "Result checked",
  agent_decision_recorded: "Decision recorded",
  system_error: "System error",
  recovery_approved: "Approved by a person",
  user_signed_in: "Signed in",
  user_sign_in_failed: "Sign-in failed",
  user_signed_out: "Signed out",
  user_created: "Login created",
  user_password_reset: "Password reset",
};

const ALERT_TYPES: ReadonlySet<AuditEventType> = new Set(["system_error", "user_sign_in_failed"]);

const FEEDS: readonly { readonly key: AuditFeed; readonly label: string }[] = [
  { key: "recovery", label: "Recovery activity" },
  { key: "access", label: "Sign-ins" },
];

interface AuditLogPageProps {
  readonly searchParams: Promise<{ view?: string }>;
}

export default async function AuditLogPage({ searchParams }: AuditLogPageProps) {
  const { view } = await searchParams;
  const feed: AuditFeed = view === "access" ? "access" : "recovery";
  const merchantId = await requireMerchantId();
  const recorded = await loadRecordedAuditEvents(merchantId, feed);

  return (
    <main className="flex-1 pb-12">
      <PageHeader
        title="Audit log"
        description="Every recorded decision and sign-in, chained by hash: editing or deleting a past entry breaks the chain, and the check below would show it."
      />

      <div className="flex flex-col gap-6 px-4 pt-8 sm:px-8 lg:px-14">
        {recorded ? (
          <section
            aria-labelledby="chain-heading"
            className={cn(
              "flex flex-wrap items-center justify-between gap-4 px-5 py-5 text-on-shell sm:px-8",
              "bg-shell",
            )}
          >
            <div className="flex items-center gap-4">
              <ChainGlyph intact={recorded.chain.verified} />
              <div>
                <h2 id="chain-heading" className="text-lg font-bold">
                  {recorded.chain.verified ? "Chain intact" : `Chain broken at entry ${recorded.chain.brokenAtSeq}`}
                </h2>
                <p className="text-sm text-on-shell-muted">
                  {recorded.chain.verified
                    ? `${formatCount(recorded.chain.checked)} ${recorded.chain.checked === 1 ? "entry" : "entries"} re-hashed and matched just now.`
                    : recorded.chain.reason}
                </p>
              </div>
            </div>
            {recorded.chain.headHash ? (
              <p className="text-sm text-on-shell-muted">
                Latest hash <code className="font-mono text-on-shell">{recorded.chain.headHash.slice(0, 16)}…</code>
              </p>
            ) : null}
          </section>
        ) : null}

        <nav aria-label="Audit feeds" className="flex gap-2">
          {FEEDS.map(({ key, label }) => (
            <Link
              key={key}
              href={key === "recovery" ? "/audit-log" : "/audit-log?view=access"}
              aria-current={feed === key ? "page" : undefined}
              className={cn(
                "flex h-11 items-center gap-2 rounded border px-4 text-sm font-bold transition-colors duration-150",
                feed === key ? "border-shell bg-shell text-on-shell" : "border-border bg-surface text-ink-2 hover:border-foreground",
              )}
            >
              {label}
              {recorded ? <span className="font-normal tabular-nums opacity-80">{formatCount(recorded.counts[key])}</span> : null}
            </Link>
          ))}
        </nav>

        <Card>
          {!recorded || recorded.events.length === 0 ? (
            <EmptyState
              icon={ScrollText}
              title={feed === "access" ? "No sign-ins recorded yet" : "No recovery activity recorded yet"}
              description={
                feed === "access"
                  ? "Sign-ins, sign-outs and login changes for this merchant will appear here."
                  : "Decisions are recorded when a recovery is run from the CLI. This demo's pages compute their views on the fly and record nothing."
              }
              action={feed === "access" ? undefined : { label: "See this run's journeys", href: "/recovery" }}
            />
          ) : (
            <ol className="divide-y divide-border">
              {recorded.events.map(({ event, seq, actor }) => (
                <li
                  key={event.id}
                  className="grid grid-cols-[4.5rem_1fr] gap-x-4 gap-y-1 px-5 py-3.5 md:grid-cols-[4.5rem_8rem_11rem_1fr_auto] md:items-center"
                >
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">{seq !== null ? `No. ${seq}` : "Earlier"}</span>
                  <span className="text-sm tabular-nums text-ink-2 md:order-none">{formatDateTime(event.occurredAt)}</span>
                  <span className="col-start-2 md:col-start-auto">
                    <Badge variant={ALERT_TYPES.has(event.type) ? "danger" : "neutral"}>{EVENT_LABELS[event.type]}</Badge>
                  </span>
                  <span className="col-start-2 text-sm text-foreground md:col-start-auto">
                    {event.summary}
                    <span className="block text-xs text-muted-foreground">{actor}</span>
                  </span>
                  {event.transactionId ? (
                    <Link
                      href={`/dashboard/diagnosis/${event.transactionId}`}
                      className="col-start-2 font-mono text-xs font-semibold text-foreground underline underline-offset-4 hover:underline md:col-start-auto"
                    >
                      {event.transactionId}
                    </Link>
                  ) : (
                    <span className="hidden md:block" />
                  )}
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </main>
  );
}

/** Three ledger entries joined by a rule: solid when the chain holds, broken when it doesn't. */
function ChainGlyph({ intact }: { readonly intact: boolean }) {
  return (
    <svg width="56" height="16" viewBox="0 0 56 16" aria-hidden="true" className="shrink-0">
      <path d="M8 8H48" stroke="#FFFFFF" strokeWidth={2} strokeDasharray={intact ? undefined : "4 4"} />
      {[2, 22, 42].map((x) => (
        <rect key={x} x={x} y={2} width={12} height={12} fill={intact ? "#FFFFFF" : "#111111"} stroke="#FFFFFF" strokeWidth={2} />
      ))}
    </svg>
  );
}
