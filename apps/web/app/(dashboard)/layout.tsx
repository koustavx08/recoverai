import type { ReactNode } from "react";
import { auth } from "@/auth";
import { AppShell } from "@/components/layout/app-shell";
import { merchantName } from "@/lib/labels";

/** Every authenticated dashboard route lives in this route group (URL paths are unaffected — `(dashboard)` is excluded from the path) so `/login` can render without the shell. */
export default async function DashboardGroupLayout({ children }: { children: ReactNode }) {
  const session = await auth();
  const merchantId = session?.user?.merchantId ?? "";
  return (
    <AppShell email={session?.user?.email ?? ""} merchant={merchantName(merchantId)}>
      {children}
    </AppShell>
  );
}
