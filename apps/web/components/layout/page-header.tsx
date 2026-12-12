import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

interface Crumb {
  readonly label: string;
  readonly href?: string;
}

interface PageHeaderProps {
  readonly title: string;
  readonly description?: string;
  readonly breadcrumb?: readonly Crumb[];
  readonly actions?: ReactNode;
}

/** The report's page head: title set large, a full ink rule beneath. */
export function PageHeader({ title, description, breadcrumb, actions }: PageHeaderProps) {
  return (
    <header className="mx-4 flex flex-col gap-3 border-b border-foreground pb-5 pt-6 sm:mx-8 sm:pt-8 lg:mx-14">
      {breadcrumb && breadcrumb.length > 0 ? (
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
            {breadcrumb.map((crumb, index) => (
              <li key={crumb.label} className="flex items-center gap-1">
                {index > 0 ? <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" /> : null}
                {crumb.href ? (
                  <Link href={crumb.href} className="font-semibold text-ink-2 hover:underline">
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current="page">{crumb.label}</span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 className="text-xl font-bold tracking-[-0.015em] text-foreground sm:text-[1.75rem] sm:leading-tight">{title}</h1>
          {description ? <p className="measure text-base text-ink-2">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}
