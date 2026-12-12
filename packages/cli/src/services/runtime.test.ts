import { describe, expect, it } from "vitest";
import { DatabaseConfigError, resolveDatabasePath } from "./runtime.js";

describe("resolveDatabasePath", () => {
  it("uses a file: DATABASE_URL", () => {
    expect(resolveDatabasePath({ DATABASE_URL: "file:/tmp/x.db" })).toMatch(/x\.db$/);
  });

  it("refuses a non-file DATABASE_URL without echoing it", () => {
    expect(() =>
      resolveDatabasePath({ DATABASE_URL: "postgresql://u:secret@h/db" }),
    ).toThrow(DatabaseConfigError);
    expect(() =>
      resolveDatabasePath({ DATABASE_URL: "postgresql://u:secret@h/db" }),
    ).not.toThrow(/secret/);
  });

  it("defaults to the repo's dev.db when running from the monorepo", () => {
    expect(resolveDatabasePath({}).replaceAll("\\", "/")).toMatch(
      /packages\/database\/prisma\/dev\.db$/,
    );
  });
});
