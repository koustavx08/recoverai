import { Command } from "commander";
import { CliLogger, parseOptions, printResult } from "../utils/index.js";
import { checkOptionsSchema, runCheck } from "../services/index.js";

export function checkCommand(): Command {
  return new Command("check")
    .description(
      "Ask the real provider whether a dispatched live recovery action has recovered money",
    )
    .argument("<actionId>", "the live action's executionId")
    .action(async (actionId: string) => {
      const options = parseOptions(checkOptionsSchema, { action: actionId });
      const result = await runCheck(options, new CliLogger());
      printResult(result);
      if (result.status === "error") process.exitCode = 1;
    });
}
