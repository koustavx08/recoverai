import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const fontSans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const fontMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

// Every page must render per request: a prerendered page has no nonce on
// its scripts and would be blocked by the nonce CSP (lib/csp.ts).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "RecoverAI",
  description: "AI-powered revenue recovery infrastructure for merchants.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${fontSans.variable} ${fontMono.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  );
}
