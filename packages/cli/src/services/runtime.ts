import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createSqliteDatabase, type SqliteDatabase } from "@recoverai/database/sqlite";

/**
 * Where the CLI finds its files, in both layouts it runs from:
 * - the monorepo (src via tsx/vitest, or tsc's dist): migrations and the
 *   dev database live in packages/database/prisma, shared with the dashboard;
 * - the published npm package (one bundled file): migrations and sample
 *   data are copied next to the bundle, and data goes to ~/.recoverai.
 */
const here = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
const BUNDLED_MIGRATIONS = here("./migrations");
const REPO_PRISMA_DIR = here("../../../database/prisma");
const isBundled = existsSync(BUNDLED_MIGRATIONS);

export class DatabaseConfigError extends Error {}

/** `DATABASE_URL=file:...` if set; else the repo's dev.db; else ~/.recoverai/recoverai.db. */
export function resolveDatabasePath(env: NodeJS.ProcessEnv = process.env): string {
  const url = env.DATABASE_URL;
  if (url) {
    if (!url.startsWith("file:")) {
      // Never echo the URL — it may contain a password.
      throw new DatabaseConfigError(
        "The RecoverAI CLI stores data in SQLite, so DATABASE_URL must be a file: URL. Unset it to use the default location.",
      );
    }
    return resolve(url.slice("file:".length));
  }
  return isBundled
    ? join(homedir(), ".recoverai", "recoverai.db")
    : join(REPO_PRISMA_DIR, "dev.db");
}

let database: SqliteDatabase | undefined;

/** The CLI's database, opened (and migrated) once per process. */
export function openDatabase(): SqliteDatabase {
  database ??= createSqliteDatabase({
    path: resolveDatabasePath(),
    migrationsDir: isBundled ? BUNDLED_MIGRATIONS : join(REPO_PRISMA_DIR, "migrations"),
  });
  return database;
}

/** A bundled dataset: `data/<name>` in the current directory if present (the repo), else the copy shipped with the package. */
export function resolveDataFile(name: string): string {
  const local = join("data", name);
  return existsSync(local) || !isBundled ? local : here(`./data/${name}`);
}
