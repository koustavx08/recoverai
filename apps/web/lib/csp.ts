import { NextResponse, type NextRequest } from "next/server";

/**
 * Per-request nonce CSP: only scripts carrying this request's nonce (Next
 * adds it to its own inline RSC scripts and chunk tags when it sees the
 * CSP on the request) — or loaded by one ('strict-dynamic') — can run, so
 * injected inline script is blocked. `style-src` keeps 'unsafe-inline' for
 * React `style` attributes; styles can't execute code. `'unsafe-eval'` is
 * dev-only (React Refresh).
 */
export function buildContentSecurityPolicy(nonce: string, isDev: boolean): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/** Continues the request with a fresh nonce CSP on both the request (for Next's renderer) and the response (for the browser). */
export function nextWithCsp(request: NextRequest): NextResponse {
  const nonce = btoa(crypto.randomUUID());
  const csp = buildContentSecurityPolicy(nonce, process.env.NODE_ENV === "development");
  const headers = new Headers(request.headers);
  headers.set("content-security-policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}
