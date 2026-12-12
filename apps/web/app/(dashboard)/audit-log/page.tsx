import { ScrollText } from "lucide-react";
import { Topbar } from "@/components/layout/topbar";
import { Card } from "@/components/ui/card";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { EmptyState } from "@/components/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { loadAuditTrail, loadRecordedAuditEvents, type RecordedAuditView } from "@/lib/audit";
import { formatDateTime } from "@/lib/format";
import { requireMerchantId } from "@/lib/session";
import type { AuditEvent, AuditEventType } from "@recoverai/core";

const EVENT_BADGE_VARIANT: Readonly<Record<AuditEventType, BadgeProps["variant"]>> = {
  transaction_ingested: "neutral",
  risk_assessed: "accent",
  strategy_selected: "accent",
  recovery_action_executed: "warning",
  recovery_verified: "success",
  agent_decision_recorded: "neutral",
  system_error: "danger",
  recovery_approved: "warning",
  user_signed_in: "success",
  user_sign_in_failed: "danger",
  user_signed_out: "neutral",
  user_created: "accent",
  user_password_reset: "warning",
};

function EventsTable({ events }: { events: readonly AuditEvent[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Timestamp</TableHead>
          <TableHead>Transaction</TableHead>
          <TableHead>Event</TableHead>
          <TableHead>Actor</TableHead>
          <TableHead>Summary</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {events.map((event) => (
          <TableRow key={event.id}>
            <TableCell className="whitespace-nowrap text-muted-foreground">
              {formatDateTime(event.occurredAt)}
            </TableCell>
            <TableCell className="font-mono text-xs">{event.transactionId}</TableCell>
            <TableCell>
              <Badge variant={EVENT_BADGE_VARIANT[event.type]}>
                {event.type.replace(/_/g, " ")}
              </Badge>
            </TableCell>
            <TableCell className="font-mono text-xs text-muted-foreground">
              {event.actorId}
            </TableCell>
            <TableCell className="text-foreground">{event.summary}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function RecordedEvents({ recorded }: { recorded: RecordedAuditView | null }) {
  if (!recorded) return null;
  const { chain } = recorded;
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-semibold text-foreground">Recorded events</h2>
        <Badge variant={chain.verified ? "success" : "danger"}>
          {chain.verified ? "hash chain intact" : `hash chain broken at seq ${chain.brokenAtSeq}`}
        </Badge>
      </div>
      <Card>
        <EventsTable events={recorded.events} />
        {recorded.events.length === 0 ? (
          <EmptyState
            icon={ScrollText}
            title="Nothing recorded yet"
            description="Sign-ins, CLI recover/pipeline/approve runs and approvals appear here."
            className="rounded-none border-0 border-t"
          />
        ) : null}
      </Card>
      <p className="text-xs text-muted-foreground">
        Showing {recorded.events.length} of {recorded.total} event(s) written to the durable, hash-chained
        audit store{chain.verified ? "" : ` — ${chain.reason}`}. Verify from the CLI with{" "}
        <code>recoverai audit verify</code>.
      </p>
    </section>
  );
}

export default async function AuditLogPage() {
  const merchantId = await requireMerchantId();
  const [view, recorded] = await Promise.all([loadAuditTrail(merchantId), loadRecordedAuditEvents(merchantId)]);

  return (
    <>
      <Topbar
        title="Audit Log"
        description="Recorded events from the durable store, and every stage decision of a live pipeline run"
      />
      <main className="flex flex-1 flex-col gap-6 overflow-y-auto p-6">
        <RecordedEvents recorded={recorded} />
        <h2 className="text-sm font-semibold text-foreground">Pipeline run (computed for this view)</h2>
        {!view ? (
          <EmptyState
            icon={ScrollText}
            title="No audit events recorded yet"
            description="This log is derived from a real run of the RecoveryPipeline over the bundled sample dataset — ingest data first to populate it."
            hint="recoverai ingest --file data/samples/transactions.json"
          />
        ) : (
          <div className="flex flex-col gap-4">
            <Card>
              <EventsTable events={view.events} />
              {view.events.length === 0 ? (
                <EmptyState
                  icon={ScrollText}
                  title="No events recorded"
                  description="Every ingested transaction was skipped before any stage ran."
                  className="rounded-none border-0 border-t"
                />
              ) : null}
            </Card>

            <p className="text-xs text-muted-foreground">
              {view.events.length} event(s) derived from a real run of the RecoveryPipeline over{" "}
              {view.file}. Every event above comes from an actual stage output — nothing here is
              invented for display, and no event represents a real payment action.
            </p>
          </div>
        )}
      </main>
    </>
  );
}
