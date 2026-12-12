export interface AppConfig {
  readonly nodeEnv: "development" | "test" | "production";
  readonly isProduction: boolean;
  readonly appUrl: string;
  readonly database: {
    readonly url?: string;
  };
  readonly payments: {
    readonly provider: "simulator" | "razorpay";
    readonly razorpay?: {
      readonly keyId: string;
      readonly keySecret: string;
    };
  };
  /** Present only when every SMTP_* variable is set — used by live `notification_email` recovery. */
  readonly smtp?: {
    readonly host: string;
    readonly port: number;
    readonly user: string;
    readonly password: string;
    readonly fromAddress: string;
  };
  readonly ai: {
    readonly provider: "anthropic";
    readonly apiKey?: string;
    readonly model?: string;
    /** True only when both apiKey and model are set — i.e. an LLM-backed agent can actually run. */
    readonly isConfigured: boolean;
  };
}
