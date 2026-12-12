import { cn } from "@/lib/utils";
import { DECISION_META, type Decision } from "@/lib/decisions";

/** Fill + text pairs that keep every tag at or above 4.5:1. */
const TAG_STYLES: Readonly<Record<Decision, string>> = {
  act: "bg-line-act text-white",
  wait: "bg-line-wait text-foreground",
  block: "bg-line-block text-white",
  escalate: "bg-line-escalate text-white",
  skip: "border border-line-skip bg-transparent text-muted-foreground",
};

const SWATCH_STYLES: Readonly<Record<Decision, string>> = {
  act: "bg-line-act",
  wait: "bg-line-wait",
  block: "bg-line-block",
  escalate: "bg-line-escalate",
  skip: "border border-line-skip bg-transparent",
};

/** A series-coloured label with its word, never colour alone. */
export function DecisionTag({ decision, className }: { readonly decision: Decision; readonly className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-sm px-2 text-xs font-semibold",
        TAG_STYLES[decision],
        className,
      )}
    >
      {DECISION_META[decision].label}
    </span>
  );
}

/** The series key square, as in a report's chart legend. */
export function LineSwatch({ decision, className }: { readonly decision: Decision; readonly className?: string }) {
  return <span aria-hidden="true" className={cn("inline-block h-2.5 w-2.5 shrink-0", SWATCH_STYLES[decision], className)} />;
}

export const LINE_HEX: Readonly<Record<Decision, string>> = {
  act: "#1F6F43",
  wait: "#B07A12",
  block: "#6B6B6B",
  escalate: "#4B4BC8",
  skip: "#999999",
};
