import { Command } from "commander";
import {
  CliLogger,
  parseOptions,
  printRecovery,
  printRecoveryJson,
  printResult,
} from "../utils/index.js";
import { approveOptionsSchema, runApprove } from "../services/index.js";

export function approveCommand(): Command {
  return new Command("approve")
    .description(
      "Approve a pending, approval-gated recovery action and execute it (in the mode it was requested in)",
    )
    .argument(
      "<actionId>",
      "the pending action's executionId, as printed by `recoverai recover`",
    )
    .option("--approver <name>", "who is approving (defaults to the current OS user)")
    .option(
      "--email <address>",
      "customer email for a live payment link or email (used for this run only, never stored)",
    )
    .option("--json", "print machine-readable JSON instead of a formatted report")
    .action(async (actionId: string, rawOptions: Record<string, unknown>) => {
      const options = parseOptions(approveOptionsSchema, {
        ...rawOptions,
        action: actionId,
      });
      const result = await runApprove(options, new CliLogger());

      if (result.status === "recovered") {
        if (result.json) printRecoveryJson(result);
        else printRecovery(result);
        return;
      }

      printResult(result);
      if (result.status === "error") process.exitCode = 1;
    });
}
