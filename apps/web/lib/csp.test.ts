import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import type { Session } from "next-auth";
import { authConfig } from "../auth.config";
import { buildContentSecurityPolicy } from "./csp";

const signedIn = {
  user: { email: "a@example.com", merchantId: "mer_1" },
  expires: "2099-01-01",
} as Session;

function authorize(path: string, auth: Session | null) {
  return authConfig.callbacks.authorized({
    auth,
    request: new NextRequest(`http://localhost:3000${path}`),
  });
}

describe("buildContentSecurityPolicy", () => {
  it("allows scripts only by nonce, never 'unsafe-inline'", () => {
    const csp = buildContentSecurityPolicy("abc", false);
    expect(csp).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(csp).not.toMatch(/script-src[^;]*unsafe-inline/);
    expect(csp).not.toContain("unsafe-eval");
    expect(buildContentSecurityPolicy("abc", true)).toContain("'unsafe-eval'");
  });
});

describe("authorized (route gate + CSP)", () => {
  it("redirects a signed-out request to /login with a callbackUrl", () => {
    const response = authorize("/dashboard", null);
    expect(response.status).toBe(302);
    const location = new URL(response.headers.get("location") ?? "");
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("callbackUrl")).toBe(
      "http://localhost:3000/dashboard",
    );
  });

  it("redirects a signed-in visit to /login on to /dashboard", () => {
    const response = authorize("/login", signedIn);
    expect(new URL(response.headers.get("location") ?? "").pathname).toBe("/dashboard");
  });

  it("lets allowed requests through with a fresh nonce CSP on request and response", () => {
    const a = authorize("/dashboard", signedIn);
    const b = authorize("/login", null);
    const cspA = a.headers.get("content-security-policy") ?? "";
    expect(cspA).toMatch(/'nonce-[^']+'/);
    expect(b.headers.get("content-security-policy")).not.toBe(cspA);
    expect(a.headers.get("x-middleware-request-content-security-policy")).toBe(cspA);
  });
});
