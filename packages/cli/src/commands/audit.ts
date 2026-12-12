import { Command } from "commander";
import { printResult } from "../utils/index.js";
import { runAuditVerify } from "../services/index.js";

export function auditCommand(): Command {
  const command = new Command("audit").description("Audit log integrity tools");
  command
    .command("verify")
    .description(
      "Recompute the audit log's hash chain and report any edited, deleted or inserted event",
    )
    .action(async () => {
      const result = await runAuditVerify();
      printResult(result);
      if (result.status === "error") process.exitCode = 1;
    });
  return command;
}
