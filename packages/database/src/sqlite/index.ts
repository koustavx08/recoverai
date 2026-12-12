/**
 * `@recoverai/database/sqlite` — the Prisma-free `node:sqlite` backend used
 * by the CLI. Kept off the package root so importing it never loads Prisma.
 */
export * from "./sqlite-database.js";
export {
  AUDIT_CHAIN_GENESIS,
  hashAuditEvent,
  verifyAuditChainRows,
  type AuditChainReport,
  type AuditChainRow,
} from "../prisma/audit-chain.js";
