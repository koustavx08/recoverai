import { randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { brand, type AuditEventType, type User } from "@recoverai/core";
import type { Database } from "@recoverai/database";
import { openDatabase } from "./runtime.js";
import { errorResult, type CommandResult } from "./types.js";

export const userAddOptionsSchema = z.object({
  email: z.string().email(),
  merchant: z.string().min(1, "merchant id is required"),
});
export type UserAddOptions = z.infer<typeof userAddOptionsSchema>;

export const userResetOptionsSchema = z.object({ email: z.string().email() });
export type UserResetOptions = z.infer<typeof userResetOptionsSchema>;

/** Random, printed once, never stored in clear — the operator hands it to the user. */
function generatePassword(): string {
  return randomBytes(18).toString("base64url");
}

async function audit(
  db: Database,
  user: User,
  type: AuditEventType,
  summary: string,
): Promise<void> {
  await db.auditEvents.append({
    id: brand(randomUUID()),
    type,
    merchantId: user.merchantId,
    actorType: "system",
    actorId: "recoverai-cli",
    summary,
    data: { userId: user.id },
    occurredAt: brand(new Date().toISOString()),
  });
}

/** `recoverai user add`: provisions a dashboard login scoped to one merchant. */
export async function runUserAdd(options: UserAddOptions): Promise<CommandResult> {
  const db = openDatabase();
  if (await db.users.findByEmail(options.email)) {
    return errorResult(
      "user",
      `A user with email "${options.email}" already exists — use \`recoverai user reset-password\`.`,
    );
  }

  const password = generatePassword();
  const user: User = {
    id: brand(randomUUID()),
    email: options.email,
    passwordHash: await bcrypt.hash(password, 10),
    merchantId: brand(options.merchant),
    createdAt: brand(new Date().toISOString()),
    failedLoginAttempts: 0,
    lockedUntil: null,
  };
  await db.users.save(user);
  await audit(db, user, "user_created", `Dashboard user ${user.email} created.`);

  return {
    status: "ok",
    command: "user",
    message: `Created ${user.email} for merchant ${options.merchant}. Password (shown once): ${password}`,
  };
}

/** `recoverai user reset-password`: new random password, clears any lockout. */
export async function runUserResetPassword(
  options: UserResetOptions,
): Promise<CommandResult> {
  const db = openDatabase();
  const existing = await db.users.findByEmail(options.email);
  if (!existing) return errorResult("user", `No user with email "${options.email}".`);

  const password = generatePassword();
  const user: User = {
    ...existing,
    passwordHash: await bcrypt.hash(password, 10),
    failedLoginAttempts: 0,
    lockedUntil: null,
  };
  await db.users.save(user);
  await audit(db, user, "user_password_reset", `Password reset for ${user.email}.`);

  return {
    status: "ok",
    command: "user",
    message: `Password reset for ${user.email}. New password (shown once): ${password}`,
  };
}
