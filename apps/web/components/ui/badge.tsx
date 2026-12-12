import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** Status label for non-decision states. Text uses the ink tones, all >= 4.5:1. */
const badgeVariants = cva("inline-flex items-center gap-1 whitespace-nowrap rounded-sm px-2 py-0.5 text-xs font-semibold", {
  variants: {
    variant: {
      neutral: "bg-muted text-ink-2",
      success: "bg-line-act/15 text-ink-act",
      warning: "bg-line-wait/20 text-ink-wait",
      danger: "bg-signal/10 text-signal",
      accent: "bg-line-escalate/10 text-ink-escalate",
    },
  },
  defaultVariants: { variant: "neutral" },
});

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
