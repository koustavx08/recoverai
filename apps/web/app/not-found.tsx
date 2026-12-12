import Link from "next/link";
import { Compass } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh w-full flex-col items-center justify-center gap-3 bg-background px-6 text-center">
      <Compass className="h-8 w-8 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
      <h1 className="text-xl font-bold text-foreground">Nothing at this address</h1>
      <p className="max-w-md text-base text-ink-2">
        It may be a payment that belongs to another merchant, or one that isn&apos;t in this run. Payments lists every one you can open.
      </p>
      <Link href="/transactions" className={buttonVariants({ className: "mt-2" })}>
        Go to Payments
      </Link>
    </div>
  );
}
