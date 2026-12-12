import type { NextConfig } from "next";

/**
 * Baseline security headers applied to every response. The
 * Content-Security-Policy is per-request (nonce-based), so it's set by
 * middleware — see lib/csp.ts and auth.config.ts.
 */
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
] as const;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@recoverai/core", "@recoverai/database", "@recoverai/analysis"],
  async headers() {
    return [{ source: "/:path*", headers: [...SECURITY_HEADERS] }];
  },
};

export default nextConfig;
