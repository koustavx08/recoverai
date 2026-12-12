import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { DEMO_USERS, DEMO_USER_PASSWORD } from "@/lib/auth-seed";
import { merchantName } from "@/lib/labels";
import { SubmitButton } from "./submit-button";

interface LoginPageProps {
  readonly searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}

const ERROR_MESSAGES: Readonly<Record<string, string>> = {
  CredentialsSignin: "That email and password don't match. Check them, or use a demo merchant below.",
};

const MERCHANT_BLURBS: Readonly<Record<string, string>> = {
  mer_aurora_retail: "Retail checkout: card and UPI failures, abandoned carts.",
  mer_northwind_saas: "Subscriptions: renewals, expired cards, retries.",
};

const LINES = [
  { color: "#1F6F43", label: "Act", text: "recover it automatically" },
  { color: "#B07A12", label: "Wait", text: "ask a person to approve" },
  { color: "#6B6B6B", label: "Block", text: "refuse a pointless retry" },
  { color: "#4B4BC8", label: "Escalate", text: "hand it to a person" },
] as const;

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { callbackUrl, error } = await searchParams;
  const redirectTo = callbackUrl && callbackUrl.startsWith("/") ? callbackUrl : "/demo";

  async function login(formData: FormData) {
    "use server";
    try {
      await signIn("credentials", {
        email: formData.get("email"),
        password: formData.get("password"),
        redirectTo,
      });
    } catch (signInError) {
      if (signInError instanceof AuthError) {
        redirect(`/login?error=${signInError.type}`);
      }
      throw signInError;
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.1fr)_minmax(26rem,1fr)]">
      <section className="flex flex-col justify-between gap-10 bg-shell px-6 py-10 text-on-shell sm:px-12 lg:py-14">
        <div className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
          <span aria-hidden="true" className="block h-3.5 w-3.5 bg-signal" />
          RecoverAI
        </div>

        <div className="flex flex-col gap-6">
          <h1 className="max-w-[16ch] text-3xl font-semibold leading-[1.05] tracking-[-0.03em] sm:text-4xl">
            Revenue recovery that knows when not to act.
          </h1>
          <p className="measure text-base text-on-shell-muted">
            Every failed payment goes through the same six stages. RecoverAI then rules on it, shows its evidence, and records the decision in a
            tamper-evident log.
          </p>
          <ul className="flex flex-col border-t border-on-shell/30">
            {LINES.map((line) => (
              <li key={line.label} className="flex items-center gap-3 border-b border-on-shell/30 py-2.5 text-base">
                <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0" style={{ backgroundColor: line.color }} />
                <span className="w-20 font-semibold">{line.label}</span>
                <span className="text-on-shell-muted">{line.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-sm text-on-shell-muted">Read-only demo on sample data. Recoveries shown are simulated.</p>
      </section>

      <section className="flex items-center justify-center bg-background px-6 py-12 sm:px-12">
        <div className="flex w-full max-w-sm flex-col gap-8">
          <div className="flex flex-col gap-3">
            <h2 className="text-xl font-bold">Explore the demo</h2>
            <p className="text-sm text-ink-2">Pick a merchant. Each sees only its own payments.</p>
            {DEMO_USERS.map((demo) => (
              <form key={demo.email} action={login}>
                <input type="hidden" name="email" value={demo.email} />
                <input type="hidden" name="password" value={DEMO_USER_PASSWORD} />
                <SubmitButton
                  pendingLabel="Opening…"
                  className="flex min-h-16 w-full flex-col items-start justify-center gap-0.5 border border-foreground bg-surface px-4 py-3 text-left transition-colors duration-150 hover:bg-shell hover:text-on-shell"
                >
                  <span className="text-base font-bold">Continue as {merchantName(demo.merchantId)}</span>
                  <span className="text-sm opacity-80">{MERCHANT_BLURBS[demo.merchantId] ?? demo.email}</span>
                </SubmitButton>
              </form>
            ))}
          </div>

          <div className="flex flex-col gap-4 border-t border-border pt-6">
            <h2 className="text-base font-bold">Sign in with an account</h2>
            {error ? (
              <p role="alert" className="border-l-0 border border-signal/50 bg-signal/5 px-3 py-2 text-sm font-semibold text-signal">
                {ERROR_MESSAGES[error] ?? "Sign-in didn't work. Please try again."}
              </p>
            ) : null}
            <form action={login} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="email" className="text-sm font-semibold text-ink-2">
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@company.com"
                  className="h-11 rounded border border-border bg-surface px-3 text-base text-foreground placeholder:text-muted-foreground"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="password" className="text-sm font-semibold text-ink-2">
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="h-11 rounded border border-border bg-surface px-3 text-base text-foreground"
                />
              </div>
              <SubmitButton
                pendingLabel="Signing in…"
                className="mt-1 h-11 rounded bg-shell px-5 text-sm font-bold text-on-shell transition-colors duration-150 hover:bg-shell-2"
              >
                Sign in
              </SubmitButton>
            </form>
            <p className="text-xs text-muted-foreground">
              Demo logins: {DEMO_USERS.map((d) => d.email).join(", ")} · password <code className="font-mono">{DEMO_USER_PASSWORD}</code>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
