import bcrypt from "bcryptjs";
import { afterAll, describe, expect, it } from "vitest";
import { createPrismaDatabase, getPrismaClient } from "@recoverai/database";
import { runUserAdd, runUserResetPassword } from "./user-service.js";
import { runAuditVerify } from "./audit-service.js";

const email = `cli_test_${Date.now()}@example.com`;

afterAll(async () => {
  await getPrismaClient().user.deleteMany({ where: { email } });
});

function passwordFrom(message: string): string {
  const match = /: (\S+)$/.exec(message);
  if (!match?.[1]) throw new Error(`no password in "${message}"`);
  return match[1];
}

describe("user provisioning", () => {
  it("creates a merchant-scoped login whose printed password is the only copy", async () => {
    const result = await runUserAdd({ email, merchant: "mer_cli_test" });
    if (result.status !== "ok") throw new Error(`unexpected ${result.status}`);

    const user = await createPrismaDatabase().users.findByEmail(email);
    expect(user?.merchantId).toBe("mer_cli_test");
    expect(user?.passwordHash).not.toContain(passwordFrom(result.message));
    expect(
      await bcrypt.compare(passwordFrom(result.message), user?.passwordHash ?? ""),
    ).toBe(true);
  });

  it("refuses a duplicate email", async () => {
    expect((await runUserAdd({ email, merchant: "mer_cli_test" })).status).toBe("error");
  });

  it("resets the password and clears a lockout", async () => {
    const db = createPrismaDatabase();
    const before = await db.users.findByEmail(email);
    if (!before) throw new Error("missing user");
    await db.users.save({
      ...before,
      failedLoginAttempts: 5,
      lockedUntil: before.createdAt,
    });

    const result = await runUserResetPassword({ email });
    if (result.status !== "ok") throw new Error(`unexpected ${result.status}`);

    const after = await db.users.findByEmail(email);
    expect(after).toMatchObject({ failedLoginAttempts: 0, lockedUntil: null });
    expect(
      await bcrypt.compare(passwordFrom(result.message), after?.passwordHash ?? ""),
    ).toBe(true);
  });

  it("errors resetting an unknown user", async () => {
    expect((await runUserResetPassword({ email: "nobody@example.com" })).status).toBe(
      "error",
    );
  });
});

describe("audit verify", () => {
  it("reports the dev database's audit chain as intact", async () => {
    const result = await runAuditVerify();
    expect(result).toMatchObject({ status: "ok" });
  });
});
