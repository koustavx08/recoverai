import { formatMoney } from "./format";
import {
  ACTION_LABELS,
  DIAGNOSIS_LABELS,
  FAILURE_LABELS,
  INTERVENTION_LABELS,
  METHOD_LABELS,
  RECOVERABILITY_LABELS,
  STRATEGY_LABELS,
} from "./labels";

/**
 * Agent-generated text (rationales, explanations, evidence, narratives) is
 * written for audit logs and carries internal codes and raw units. This
 * rewrites it for people on display only; the stored text is untouched.
 */
const LOWER_CODES: Readonly<Record<string, string>> = {
  ...METHOD_LABELS,
  ...ACTION_LABELS,
  ...FAILURE_LABELS,
  ...DIAGNOSIS_LABELS,
  ...STRATEGY_LABELS,
};
const UPPER_CODES: Readonly<Record<string, string>> = { ...RECOVERABILITY_LABELS, ...INTERVENTION_LABELS };

function label(code: string): string | undefined {
  const found = LOWER_CODES[code] ?? UPPER_CODES[code];
  return found ? found.toLowerCase() : undefined;
}

export function humanize(text: string): string {
  return text
    .replace(/(\d+) ([A-Z]{3}) \(smallest unit\)/g, (_, amount: string, currency: string) =>
      formatMoney({ amount: Number(amount), currency }),
    )
    .replace(/"([A-Za-z][A-Za-z0-9_]*)"/g, (match, code: string) => label(code) ?? match)
    .replace(/\b([A-Z]+(?:_[A-Z]+)+)\b/g, (match, code: string) => label(code) ?? match)
    .replace(/\b([a-z]+(?:_[a-z]+)+)\b/g, (match, code: string) => label(code) ?? match)
    // "1 recorded attempt(s)" -> "1 recorded attempt"; "3 attempt(s)" -> "3 attempts"
    .replace(/\b(\d+)((?:\s+[a-z]+){0,3})\s+([a-z]+)\(s\)/g, (_, n: string, middle: string, word: string) =>
      `${n}${middle} ${n === "1" ? word : `${word}s`}`,
    )
    .replace(/\b([a-z]+)\(s\)/g, "$1s");
}
