import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import "./globals.css";

// One grotesk carries everything; reference numbers use its tabular figures.
const fontSans = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-sans", weight: ["400", "500", "600", "700", "800"] });

// Every page must render per request: a prerendered page has no nonce on
// its scripts and would be blocked by the nonce CSP (lib/csp.ts).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "RecoverAI",
  description: "Revenue recovery that knows when not to act: every failed payment ruled on, with evidence and an audit trail.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${fontSans.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  );
}
