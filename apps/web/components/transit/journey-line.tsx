import { cn } from "@/lib/utils";
import { DECISION_META, STATIONS, type Decision } from "@/lib/decisions";

/**
 * One payment's progress through the six stages, set like a report's stage
 * chart: a bar of six equal cells. Stages it passed are ink; the stage where
 * its decision was made takes its decision's colour; stages it never needed
 * stay as an outline. Labels sit under each cell from `sm`; `compact` drops
 * them for dense lists.
 */

const FILL: Readonly<Record<Decision, string>> = {
  act: "bg-line-act",
  wait: "bg-line-wait",
  block: "bg-line-block",
  escalate: "bg-line-escalate",
  skip: "bg-line-skip",
};

interface JourneyLineProps {
  readonly decision: Decision;
  /** Index of the stage where the decision was made (0-5). */
  readonly stoppedAt: number;
  readonly compact?: boolean;
  readonly className?: string;
}

export function JourneyLine({ decision, stoppedAt, compact = false, className }: JourneyLineProps) {
  const summary = `Decided at ${STATIONS[stoppedAt]?.label ?? "the start"}: ${DECISION_META[decision].label}`;
  return (
    <div className={cn("flex w-full flex-col gap-2", className)}>
      <ol aria-label={summary} className="grid grid-cols-6 gap-0.5">
        {STATIONS.map((station, index) => {
          const passed = index < stoppedAt;
          const here = index === stoppedAt;
          return (
            <li key={station.key} className="flex flex-col gap-1.5">
              <span
                aria-hidden="true"
                className={cn(
                  "block",
                  compact ? "h-2" : "h-3",
                  here ? FILL[decision] : passed ? "bg-foreground" : "border border-border bg-transparent",
                )}
              />
              {!compact ? (
                <span className={cn("hidden text-xs sm:block", here ? "font-semibold text-foreground" : passed ? "text-ink-2" : "text-muted-foreground")}>
                  {station.label}
                </span>
              ) : null}
              <span className="sr-only">{here ? "decided here" : passed ? "passed" : "not needed"}</span>
            </li>
          );
        })}
      </ol>
      <p className={cn("text-xs text-ink-2", !compact && "sm:hidden")}>
        Decided at <span className="font-semibold text-foreground">{STATIONS[stoppedAt]?.label}</span>
      </p>
    </div>
  );
}
