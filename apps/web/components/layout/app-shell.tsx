import type { ReactNode } from "react";
import { MobileNavProvider } from "./mobile-nav-context";
import { Sidebar } from "./sidebar";

interface AppShellProps {
  readonly children: ReactNode;
  readonly email: string;
  readonly merchant: string;
}

/**
 * The page scrolls as a document (no inner scroll box): the rail is sticky on
 * wide screens and a drawer below `lg`. "Simulated" is said once, here.
 */
export function AppShell({ children, email, merchant }: AppShellProps) {
  return (
    <MobileNavProvider>
      <div className="min-h-dvh lg:flex">
        <Sidebar email={email} merchant={merchant} />
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="mx-4 flex min-h-9 flex-wrap items-center gap-x-2 border-b border-border py-2 text-[13px] text-muted-foreground sm:mx-8 lg:mx-14">
            <span className="font-semibold text-foreground">Read-only demo on sample data. Recoveries shown are simulated.</span>
            <span>Live recovery runs from the CLI.</span>
          </p>
          {children}
        </div>
      </div>
    </MobileNavProvider>
  );
}
