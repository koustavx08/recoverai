import { Command } from "commander";
import { parseOptions, printResult } from "../utils/index.js";
import {
  runUserAdd,
  runUserResetPassword,
  userAddOptionsSchema,
  userResetOptionsSchema,
} from "../services/index.js";
import type { CommandResult } from "../services/index.js";

function finish(result: CommandResult): void {
  printResult(result);
  if (result.status === "error") process.exitCode = 1;
}

export function userCommand(): Command {
  const command = new Command("user").description(
    "Manage dashboard logins (each scoped to one merchant)",
  );
  command
    .command("add")
    .description("Create a dashboard login with a generated password (printed once)")
    .requiredOption("--email <address>", "login email")
    .requiredOption("--merchant <id>", "merchant id this login can see")
    .action(async (raw: unknown) =>
      finish(await runUserAdd(parseOptions(userAddOptionsSchema, raw))),
    );
  command
    .command("reset-password")
    .description("Generate a new password (printed once) and clear any lockout")
    .requiredOption("--email <address>", "login email")
    .action(async (raw: unknown) =>
      finish(await runUserResetPassword(parseOptions(userResetOptionsSchema, raw))),
    );
  return command;
}
