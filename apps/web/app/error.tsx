"use client";

import { useEffect } from "react";
import { AlertOctagon } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  useEffect(() => {
    console.error("[web:error]", error);
  }, [error]);

  return (
    <div className="flex min-h-dvh w-full flex-col items-center justify-center gap-3 bg-background px-6 text-center">
      <AlertOctagon className="h-8 w-8 text-ink-block" strokeWidth={1.75} aria-hidden="true" />
      <h1 className="text-xl font-bold text-foreground">This page didn&apos;t load</h1>
      <p className="max-w-md text-base text-ink-2">
        The dashboard hit an error while drawing it. No payment or recovery was affected. Try again, and if it keeps happening, go back to the overview.
      </p>
      {error.digest ? (
        <code className="rounded bg-muted px-2 py-1 font-mono text-xs text-ink-2">
          {error.digest}
        </code>
      ) : null}
      <Button onClick={reset} className="mt-2">
        Try again
      </Button>
    </div>
  );
}
