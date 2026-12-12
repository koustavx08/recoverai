import { verifyAuditChain } from "@recoverai/database";
import { errorResult, type CommandResult } from "./types.js";

/** `recoverai audit verify`: recomputes the audit log's hash chain. */
export async function runAuditVerify(): Promise<CommandResult> {
  const report = await verifyAuditChain();
  const legacy =
    report.legacyUnchained > 0
      ? ` ${report.legacyUnchained} older event(s) predate the chain and are not covered.`
      : "";
  if (!report.verified) {
    return errorResult(
      "audit",
      `Audit chain BROKEN at seq ${report.brokenAtSeq}: ${report.reason}.${legacy}`,
    );
  }
  return {
    status: "ok",
    command: "audit",
    message:
      `Audit chain intact: ${report.checked} event(s) verified.${legacy}` +
      (report.headHash
        ? ` Head hash: ${report.headHash} — keep a copy outside this database to detect truncation.`
        : ""),
  };
}
