import type { RecoveryActionType } from "@recoverai/core";
import { loadConfig, type AppConfig } from "@recoverai/config";
import {
  RazorpayRecoveryActionProvider,
  SmtpEmailProvider,
  type RecoveryActionProvider,
} from "@recoverai/integrations";

export type LiveProviders = Partial<Record<RecoveryActionType, RecoveryActionProvider>>;

/**
 * Real providers for whichever credentials are configured: Razorpay keys
 * enable `payment_link`, SMTP_* enables `notification_email`. Every other
 * action has no live provider and is blocked by `LiveRecoveryAgent`.
 */
export function buildLiveProviders(config: AppConfig = loadConfig()): LiveProviders {
  const providers: LiveProviders = {};
  if (config.payments.razorpay)
    providers.payment_link = new RazorpayRecoveryActionProvider(config.payments.razorpay);
  if (config.smtp) providers.notification_email = new SmtpEmailProvider(config.smtp);
  return providers;
}

export const NO_LIVE_PROVIDERS_MESSAGE =
  "Live execution needs a real provider: set RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET (payment links) and/or SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASSWORD/SMTP_FROM (emails).";
