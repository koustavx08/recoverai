import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";

/** Route loading states: the real page title, a band where the decision lives, and rows. */
export function PageSkeleton({ title, band = false, rows = 6 }: { readonly title: string; readonly band?: boolean; readonly rows?: number }) {
  return (
    <main className="flex-1 pb-12" aria-busy="true">
      <PageHeader title={title} />
      <div className="flex flex-col gap-6 px-4 pt-8 sm:px-8 lg:px-14">
        {band ? <div className="h-72 animate-pulse bg-shell" /> : null}
        <div className="flex flex-col gap-3 border border-border bg-surface p-5">
          {Array.from({ length: rows }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </div>
    </main>
  );
}
