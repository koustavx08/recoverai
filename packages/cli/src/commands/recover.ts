import { Command } from "commander";
import { CliLogger, parseOptions, printRecovery, printRecoveryJson, printResult } from "../utils/index.js";
import { recoverOptionsSchema, runRecover } from "../services/index.js";

export function recoverCommand(): Command {
  return new Command("recover")
    .description(
      "Run a recovery execution for a transaction — SIMULATED by default; --live calls a real provider",
    )
    .requiredOption("-t, --transaction <id>", "transaction id to recover")
    .option(
      "-f, --file <path>",
      "path to a transaction data file (defaults to the bundled sample dataset)",
    )
    .option("--json", "print machine-readable JSON instead of a formatted report")
    .option(
      "--seed <seed>",
      "explicit seed for the deterministic simulator (same transaction + strategy + seed always reproduces the same result)",
    )
    .option(
      "--live",
      "execute through a real provider (Razorpay payment link / SMTP email) — needs RAZORPAY_* or SMTP_* set; approval-gated strategies wait for `recoverai approve`",
    )
    .option("--email <address>", "customer email for a live payment link or email (used for this run only, never stored)")
    .action(async (rawOptions: unknown) => {
      const options = parseOptions(recoverOptionsSchema, rawOptions);
      const result = await runRecover(options, new CliLogger());

      if (result.status === "recovered") {
        if (result.json) printRecoveryJson(result);
        else printRecovery(result);
        return;
      }

      printResult(result);
      if (result.status === "error") process.exitCode = 1;
    });
}
