"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";

/** Disables itself and says so while its form's server action runs. */
export function SubmitButton({ children, pendingLabel, className }: { readonly children: ReactNode; readonly pendingLabel: string; readonly className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-disabled={pending} className={cn(className, pending && "cursor-wait opacity-70")}>
      {pending ? pendingLabel : children}
    </button>
  );
}
