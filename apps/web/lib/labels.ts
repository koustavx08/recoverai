import type {
  FailureReasonCode,
  PaymentMethod,
  RecoveryActionType,
  RecoveryOutcome,
  RecoveryStrategyType,
  RiskPriority,
  TransactionStatus,
} from "@recoverai/core";
import type { DiagnosisCategory, InterventionType, RecoverabilityAssessment } from "@recoverai/agents";

/** Plain-language labels for every internal code the UI shows. Nothing raw reaches the screen. */

export const FAILURE_LABELS: Readonly<Record<FailureReasonCode, string>> = {
  issuer_decline: "Issuer declined",
  insufficient_funds: "Insufficient funds",
  expired_card: "Expired card",
  invalid_card: "Invalid card",
  invalid_payment_details: "Invalid payment details",
  upi_failure: "UPI failure",
  network_timeout: "Network timeout",
  processor_error: "Processor error",
  risk_blocked: "Blocked by risk checks",
  customer_abandoned: "Checkout abandoned",
  authentication_failed: "Authentication failed",
  duplicate_attempt: "Duplicate attempt",
  unknown: "Unknown",
};

export const DIAGNOSIS_LABELS: Readonly<Record<DiagnosisCategory, string>> = {
  issuer_decline: "Issuer declined",
  insufficient_funds: "Insufficient funds",
  upi_failure: "UPI failure",
  network_timeout: "Network timeout",
  expired_card: "Expired card",
  repeated_failure: "Repeated failures",
  checkout_abandonment: "Checkout abandoned",
  refund_related: "Refund related",
  non_retryable: "Not retryable",
  insufficient_evidence: "Not enough evidence",
  unknown: "Unknown",
};

export const RECOVERABILITY_LABELS: Readonly<Record<RecoverabilityAssessment, string>> = {
  LIKELY_RECOVERABLE: "Likely recoverable",
  POSSIBLY_RECOVERABLE: "Possibly recoverable",
  LOW_RECOVERABILITY: "Unlikely to recover",
  INSUFFICIENT_EVIDENCE: "Not enough evidence",
};

export const INTERVENTION_LABELS: Readonly<Record<InterventionType, string>> = {
  RETRY: "Retry",
  ALTERNATE_PAYMENT_METHOD: "Another payment method",
  RECOVERY_LINK: "Payment link",
  CUSTOMER_NOTIFICATION: "Notify the customer",
  WAIT_AND_RETRY: "Wait, then retry",
  HUMAN_REVIEW: "Human review",
  NO_ACTION: "No action",
};

export const STRATEGY_LABELS: Readonly<Record<RecoveryStrategyType, string>> = {
  retry_payment: "Retry the payment",
  send_payment_link: "Send a payment link",
  switch_payment_method: "Ask for another payment method",
  offer_installments: "Offer instalments",
  manual_followup: "Personal follow-up",
  wait_and_retry: "Wait, then retry",
  manual_review: "Send to manual review",
  no_action: "Take no action",
};

export const ACTION_LABELS: Readonly<Record<RecoveryActionType, string>> = {
  auto_retry: "Automatic retry",
  notification_email: "Email the customer",
  notification_sms: "SMS the customer",
  notification_whatsapp: "WhatsApp the customer",
  payment_link: "Payment link",
  escalate_to_agent: "Hand to a person",
  none: "Nothing",
};

export const OUTCOME_LABELS: Readonly<Record<RecoveryOutcome, string>> = {
  success: "Recovered",
  failure: "Not recovered",
  pending: "Waiting for approval",
  blocked: "Withheld by policy",
  not_executed: "Not attempted",
};

export const METHOD_LABELS: Readonly<Record<PaymentMethod, string>> = {
  card: "Card",
  upi: "UPI",
  netbanking: "Net banking",
  wallet: "Wallet",
  emi: "EMI",
  bank_transfer: "Bank transfer",
  unknown: "Unknown",
};

export const PRIORITY_LABELS: Readonly<Record<RiskPriority, string>> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

export const STATUS_LABELS: Readonly<Record<TransactionStatus, string>> = {
  succeeded: "Succeeded",
  failed: "Failed",
  pending: "Pending",
  refunded: "Refunded",
  abandoned: "Abandoned",
};

/** Merchant display names for the two demo merchants; unknown ids fall back to the id. */
const MERCHANT_NAMES: Readonly<Record<string, string>> = {
  mer_aurora_retail: "Aurora Retail",
  mer_northwind_saas: "Northwind SaaS",
};

export function merchantName(merchantId: string): string {
  return MERCHANT_NAMES[merchantId] ?? merchantId;
}
