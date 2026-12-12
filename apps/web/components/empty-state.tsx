import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly description: string;
  readonly action?: { readonly label: string; readonly href: string };
  readonly className?: string;
}

/** Explains what belongs here and offers the way forward, in merchant language. */
export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 px-6 py-14 text-center", className)}>
      <Icon className="mb-1 h-7 w-7 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
      <p className="text-base font-bold text-foreground">{title}</p>
      <p className="max-w-md text-sm text-ink-2">{description}</p>
      {action ? (
        <Link href={action.href} className="mt-2 text-sm font-bold text-foreground underline underline-offset-4">
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}
